package com.fitness.service;

import com.fitness.dto.LoginResponse;
import com.fitness.dto.PhoneRegisterRequest;
import com.fitness.dto.UserResponse;
import com.fitness.model.User;
import com.fitness.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class RegisterService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final com.fitness.config.JwtTokenProvider jwtTokenProvider;

    /**
     * POST /api/auth/register-phone — đăng ký bằng SĐT + mật khẩu, đăng nhập luôn.
     * Tài khoản ở trạng thái "SĐT chưa xác thực" cho tới khi lễ tân xác thực tại quầy.
     */
    @Transactional
    public LoginResponse registerWithPhone(PhoneRegisterRequest request) {
        if (!request.password().equals(request.confirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu xác nhận không khớp!");
        }

        String phone = PhoneNumbers.requireValid(request.phone());
        if (userRepository.existsByPhone(phone)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Số điện thoại này đã được đăng ký. Vui lòng đăng nhập, hoặc liên hệ quầy lễ tân nếu đây là số của bạn.");
        }

        String email = null;
        if (request.email() != null && !request.email().isBlank()) {
            email = request.email().trim().toLowerCase(Locale.ROOT);
            if (userRepository.existsByEmailIgnoreCase(email)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Email này đã được sử dụng!");
            }
        }

        User user = userRepository.save(User.builder()
                .fullName(request.fullName().trim())
                .phone(phone)
                .phoneVerified(false)
                .email(email)
                .password(passwordEncoder.encode(request.password()))
                .authProvider("PHONE")
                .role("ROLE_CLIENT")
                .status("ACTIVE")
                .build());

        Authentication authentication = new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());
        String jwt = jwtTokenProvider.generateToken(authentication);
        return new LoginResponse(jwt, "Bearer", UserResponse.fromEntity(user));
    }
}
