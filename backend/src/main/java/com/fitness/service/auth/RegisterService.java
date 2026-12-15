package com.fitness.service.auth;

import com.fitness.config.JwtTokenProvider;
import com.fitness.dto.auth.LoginResponse;
import com.fitness.dto.auth.OtpSentResponse;
import com.fitness.dto.auth.RegisterOtpRequest;
import com.fitness.dto.auth.RegisterVerifyOtpRequest;
import com.fitness.dto.common.UserResponse;
import com.fitness.model.EmailOtpPurpose;
import com.fitness.model.EmailOtpToken;
import com.fitness.model.User;
import com.fitness.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
public class RegisterService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final DisposableEmailChecker disposableEmailChecker;
    private final EmailOtpService emailOtpService;
    private final EmailService emailService;

    /**
     * Bước 1: Kiểm tra thông tin đăng ký, chống email rác/trùng lặp, phát hành & gửi OTP 6 số về email.
     * Chưa tạo bản ghi trong bảng users cho tới khi người dùng xác thực OTP thành công.
     */
    @Transactional
    public OtpSentResponse requestRegistrationOtp(RegisterOtpRequest request) {
        if (!request.password().equals(request.confirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password confirmation does not match!");
        }

        String email = disposableEmailChecker.normalizeAndValidate(request.email());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This email is already registered. Please sign in or use Forgot password."
            );
        }

        String fullName = request.fullName().trim();
        String encodedPassword = passwordEncoder.encode(request.password());

        EmailOtpService.IssuedOtp issued = emailOtpService.issueOtp(
                email,
                EmailOtpPurpose.REGISTER,
                fullName,
                encodedPassword
        );
        emailService.sendRegistrationOtp(email, fullName, issued.rawOtp(), emailOtpService.getExpireMinutes());

        return new OtpSentResponse(
                "A 6-digit verification code has been sent to your email.",
                email,
                issued.expiresInSeconds(),
                issued.resendCooldownSeconds()
        );
    }

    /**
     * Bước 2: Xác thực mã OTP 6 số, tạo tài khoản với emailVerified=true và đăng nhập luôn.
     */
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public LoginResponse verifyRegistrationOtp(RegisterVerifyOtpRequest request) {
        String email = disposableEmailChecker.normalizeAndValidate(request.email());

        EmailOtpToken token = emailOtpService.verifyAndConsume(
                email,
                EmailOtpPurpose.REGISTER,
                request.otp()
        );

        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This email is already registered. Please sign in."
            );
        }

        String fullName = (token.getPayloadFullName() == null || token.getPayloadFullName().isBlank())
                ? email.substring(0, email.indexOf('@'))
                : token.getPayloadFullName().trim();

        User user = userRepository.save(User.builder()
                .fullName(fullName)
                .email(email)
                .username(generateUniqueUsername(email))
                .emailVerified(true)
                .emailVerifiedAt(LocalDateTime.now())
                .phone(null)
                .phoneVerified(false)
                .password(token.getPayloadPasswordHash())
                .authProvider("LOCAL")
                .role("ROLE_CLIENT")
                .status("ACTIVE")
                .build());

        Authentication authentication = new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());
        String jwt = jwtTokenProvider.generateToken(authentication);
        return new LoginResponse(jwt, "Bearer", UserResponse.fromEntity(user));
    }

    private String generateUniqueUsername(String email) {
        String localPart = email.substring(0, email.indexOf('@'));
        String base = localPart.replaceAll("[^a-zA-Z0-9._]", "");
        if (base.length() < 4) {
            base = ("user" + base).substring(0, Math.min(30, ("user" + base).length()));
        }
        if (base.length() > 30) {
            base = base.substring(0, 30);
        }

        String candidate = base;
        while (userRepository.existsByUsernameIgnoreCase(candidate)) {
            String suffix = "_" + ThreadLocalRandom.current().nextInt(100, 1000);
            int allowedBaseLength = 30 - suffix.length();
            candidate = base.substring(0, Math.min(base.length(), allowedBaseLength)) + suffix;
        }
        return candidate;
    }
}
