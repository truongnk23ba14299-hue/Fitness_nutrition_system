package com.fitness.service.auth;

import com.fitness.dto.auth.ForgotPasswordOtpRequest;
import com.fitness.dto.auth.OtpSentResponse;
import com.fitness.dto.auth.ResetPasswordOtpRequest;
import com.fitness.model.EmailOtpPurpose;
import com.fitness.model.User;
import com.fitness.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class PasswordResetService {

    private static final String NEUTRAL_RESET_SENT_MSG =
            "If this email is registered in our system, a password reset verification code has been sent.";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final DisposableEmailChecker disposableEmailChecker;
    private final EmailOtpService emailOtpService;
    private final EmailService emailService;

    /**
     * Gửi OTP đặt lại mật khẩu. Luôn trả về phản hồi trung lập nếu email không tồn tại
     * hoặc tài khoản bị khóa để chống dò email (anti-enumeration).
     */
    @Transactional
    public OtpSentResponse requestPasswordResetOtp(ForgotPasswordOtpRequest request) {
        String email = disposableEmailChecker.normalizeBasic(request.email());

        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
        if (userOpt.isPresent() && userOpt.get().isAccountNonLocked()) {
            User user = userOpt.get();
            EmailOtpService.IssuedOtp issued = emailOtpService.issueOtp(
                    email,
                    EmailOtpPurpose.RESET_PASSWORD,
                    user.getFullName(),
                    null
            );
            emailService.sendPasswordResetOtp(
                    email,
                    user.getFullName(),
                    issued.rawOtp(),
                    emailOtpService.getExpireMinutes()
            );
            return new OtpSentResponse(
                    NEUTRAL_RESET_SENT_MSG,
                    email,
                    issued.expiresInSeconds(),
                    issued.resendCooldownSeconds()
            );
        }

        return new OtpSentResponse(
                NEUTRAL_RESET_SENT_MSG,
                email,
                emailOtpService.getExpireMinutes() * 60,
                emailOtpService.getResendCooldownSeconds()
        );
    }

    /**
     * Xác thực OTP và đặt lại mật khẩu mới.
     */
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public Map<String, String> resetPassword(ResetPasswordOtpRequest request) {
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password confirmation does not match!");
        }

        String email = disposableEmailChecker.normalizeBasic(request.email());
        emailOtpService.verifyAndConsume(email, EmailOtpPurpose.RESET_PASSWORD, request.otp());

        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No account found with this email."));

        if (!user.isAccountNonLocked()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Your account has been locked. Please contact an administrator!"
            );
        }

        user.setPassword(passwordEncoder.encode(request.newPassword()));
        user.setMustChangePassword(false);
        if (!user.hasVerifiedEmail()) {
            user.setEmailVerified(true);
            user.setEmailVerifiedAt(LocalDateTime.now());
        }
        userRepository.save(user);

        return Map.of("message", "Password reset successful. You can now sign in with your new password.");
    }
}
