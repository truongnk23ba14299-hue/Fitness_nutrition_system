package com.fitness.service.auth;

import com.fitness.config.JwtTokenProvider;
import com.fitness.dto.auth.GoogleUserInfo;
import com.fitness.dto.auth.LoginRequest;
import com.fitness.dto.auth.LoginResponse;
import com.fitness.dto.common.UserResponse;
import com.fitness.model.User;
import com.fitness.repository.UserRepository;
import com.fitness.service.common.FileStorageService;
import com.fitness.service.util.PhoneNumbers;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
public class LoginService {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final JwtTokenProvider jwtTokenProvider;
    private final FileStorageService fileStorageService;

    // Đăng nhập LOCAL: chấp nhận Email, Tên đăng nhập (username) hoặc SĐT trên cùng một ô nhập liệu.
    public LoginResponse login(LoginRequest request) {
        String identifier = request.getIdentifier() == null ? "" : request.getIdentifier().trim();
        if (identifier.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vui lòng nhập số điện thoại, tên đăng nhập hoặc email"
            );
        }
        if (PhoneNumbers.looksLikePhone(identifier)) {
            String normalized = PhoneNumbers.normalize(identifier);
            if (normalized != null) {
                identifier = normalized;
            }
        }

        // Chặn tài khoản Google trước khi Spring Security/BCrypt xử lý password null.
        User found = userRepository.findByLoginId(identifier)
                .orElse(null);
        if (found != null && found.getPassword() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tài khoản này đăng ký bằng Google, vui lòng chọn Tiếp tục với Google"
            );
        }

        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(identifier, request.getPassword())
            );

        } catch (BadCredentialsException | UsernameNotFoundException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tên đăng nhập/Email hoặc mật khẩu không chính xác");
        } catch (LockedException | DisabledException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên!");
        } catch (AuthenticationException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Đăng nhập thất bại");
        }

        SecurityContextHolder.getContext().setAuthentication(authentication);
        String jwt = jwtTokenProvider.generateToken(authentication);
        User user = (User) authentication.getPrincipal();
        return new LoginResponse(jwt, "Bearer", UserResponse.fromEntity(user));
    }

    @Transactional
    public LoginResponse processGoogleUser(GoogleUserInfo googleInfo) {
        if (googleInfo == null || isBlank(googleInfo.googleId()) || isBlank(googleInfo.email())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Thông tin tài khoản Google không hợp lệ");
        }

        String googleId = googleInfo.googleId().trim();
        String email = googleInfo.email().trim().toLowerCase(Locale.ROOT);

        User user = userRepository.findByGoogleId(googleId).orElse(null);

        if (user == null) {
            // Email đã tồn tại: liên kết Google vào chính tài khoản cũ.
            user = userRepository.findByEmailIgnoreCase(email).orElse(null);
            if (user != null) {
                if (!isBlank(user.getGoogleId()) && !googleId.equals(user.getGoogleId())) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Email này đã được liên kết với một tài khoản Google khác"
                    );
                }
                user.setGoogleId(googleId);
                if (!user.hasVerifiedEmail()) {
                    user.setEmailVerified(true);
                    user.setEmailVerifiedAt(LocalDateTime.now());
                }
                if (isGoogleManagedAvatar(user.getAvatarUrl()) && !isBlank(googleInfo.picture())) {
                    user.setAvatarUrl(fileStorageService.storeGoogleAvatar(googleId, googleInfo.picture()));
                }
                // Giữ authProvider=LOCAL nếu tài khoản vốn đăng ký bằng email/mật khẩu.
                user = userRepository.save(user);
            } else {
                // Email chưa tồn tại: tạo tài khoản Google mới.
                String username = generateUniqueUsername(email);
                String fullName = !isBlank(googleInfo.name())
                        ? googleInfo.name().trim()
                        : email.substring(0, email.indexOf('@'));
                String avatarUrl = !isBlank(googleInfo.picture())
                        ? fileStorageService.storeGoogleAvatar(googleId, googleInfo.picture())
                        : null;

                user = User.builder()
                        .fullName(fullName)
                        .email(email)
                        .emailVerified(true)
                        .emailVerifiedAt(LocalDateTime.now())
                        .username(username)
                        .googleId(googleId)
                        .authProvider("GOOGLE")
                        .password(null)
                        .role("ROLE_CLIENT")
                        .status("ACTIVE")
                        .avatarUrl(avatarUrl)
                        .build();
                user = userRepository.save(user);
            }
        } else {
            // Google ID đã tồn tại: đồng bộ các thông tin còn thiếu, không tạo user mới.
            if (!email.equalsIgnoreCase(user.getEmail())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Google ID đã được liên kết với email khác"
                );
            }
            if (!user.hasVerifiedEmail()) {
                user.setEmailVerified(true);
                user.setEmailVerifiedAt(LocalDateTime.now());
            }
            if (isGoogleManagedAvatar(user.getAvatarUrl()) && !isBlank(googleInfo.picture())) {
                user.setAvatarUrl(fileStorageService.storeGoogleAvatar(googleId, googleInfo.picture()));
            }
            user = userRepository.save(user);
        }

        Authentication authentication = new UsernamePasswordAuthenticationToken(
                user, null, user.getAuthorities()
        );

        SecurityContextHolder.getContext().setAuthentication(authentication);
        if (!user.isAccountNonLocked() || !user.isEnabled()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên!");
        }
        String jwt = jwtTokenProvider.generateToken(authentication);
        return new LoginResponse(jwt, "Bearer", UserResponse.fromEntity(user));
    }

    private String generateUniqueUsername(String email) {
        String localPart = email.substring(0, email.indexOf('@'));
        String base = localPart.replaceAll("[^a-zA-Z0-9._]", "");
        if (base.length() < 4) {
            base = ("user" + base).substring(0, Math.min(30, ("user" + base).length()));
        }
        if (base.length() > 30) base = base.substring(0, 30);

        String candidate = base;
        while (userRepository.existsByUsernameIgnoreCase(candidate)) {
            String suffix = "_" + ThreadLocalRandom.current().nextInt(100, 1000);
            int allowedBaseLength = 30 - suffix.length();
            candidate = base.substring(0, Math.min(base.length(), allowedBaseLength)) + suffix;
        }
        return candidate;
    }

    private boolean isGoogleManagedAvatar(String avatarUrl) {
        if (isBlank(avatarUrl)) {
            return true;
        }
        String trimmed = avatarUrl.trim();
        if (trimmed.contains("/uploads/" + FileStorageService.GOOGLE_AVATAR_PREFIX)) {
            return true;
        }
        try {
            URI uri = URI.create(trimmed);
            return FileStorageService.isTrustedGoogleAvatarHost(uri.getHost());
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(String loginId) {
        User user = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng: " + loginId));
        return UserResponse.fromEntity(user);
    }
}
