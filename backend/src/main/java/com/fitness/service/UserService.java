package com.fitness.service;

import com.fitness.dto.*;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.User;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PackageEnrollmentRepository enrollmentRepository;
    private final PasswordEncoder passwordEncoder;

    // 1. Xem thông tin cá nhân kèm cờ hasActivePackage
    public UserProfileResponse getProfile(String email) {
        User user = userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng!"));

        boolean hasActive = enrollmentRepository.existsByUserIdAndStatus(user.getId(), EnrollmentStatus.ACTIVE);

        return new UserProfileResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getPhone(),
                user.getAddress(),
                user.getHeightCm(),
                user.getWeightKg(),
                user.getAvatarUrl(),
                user.getCreatedAt(),
                hasActive,
                user.hasVerifiedPhone(),
                user.getAuthProvider(),
                user.hasPassword(),
                user.isMustChangePassword()
        );
    }

    // 2. Cập nhật thông tin cá nhân
    @Transactional
    public UserProfileResponse updateProfile(String email, UpdateProfileRequest request) {
        User user = userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng!"));

        user.setFullName(request.fullName().trim());
        applyPhoneChange(user, request.phone());
        user.setAddress(request.address());
        user.setHeightCm(request.heightCm());
        user.setWeightKg(request.weightKg());
        String normalizedAvatar = (request.avatarUrl() == null || request.avatarUrl().isBlank())
                ? null
                : request.avatarUrl().trim();
        user.setAvatarUrl(normalizedAvatar);

        User updatedUser = userRepository.save(user);

        boolean hasActive = enrollmentRepository.existsByUserIdAndStatus(updatedUser.getId(), EnrollmentStatus.ACTIVE);

        return new UserProfileResponse(
                updatedUser.getId(),
                updatedUser.getFullName(),
                updatedUser.getEmail(),
                updatedUser.getRole(),
                updatedUser.getPhone(),
                updatedUser.getAddress(),
                updatedUser.getHeightCm(),
                updatedUser.getWeightKg(),
                updatedUser.getAvatarUrl(),
                updatedUser.getCreatedAt(),
                hasActive,
                updatedUser.hasVerifiedPhone(),
                updatedUser.getAuthProvider(),
                updatedUser.hasPassword(),
                updatedUser.isMustChangePassword()
        );
    }

    /**
     * Đổi SĐT trong hồ sơ:
     * - Chuẩn hóa + kiểm tra định dạng, không trùng người khác.
     * - Đổi sang số khác -> mất trạng thái "đã xác thực", phải ra quầy xác thực lại.
     * - Tài khoản không có email (đăng nhập bằng SĐT) không tự đổi SĐT được vì SĐT là tên đăng nhập.
     */
    private void applyPhoneChange(User user, String rawPhone) {
        String current = user.getPhone();
        String next = (rawPhone == null || rawPhone.isBlank()) ? null : PhoneNumbers.requireValid(rawPhone);

        if (java.util.Objects.equals(current, next)) return;

        boolean loginByPhone = user.getEmail() == null || user.getEmail().isBlank();
        if (loginByPhone) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Tài khoản đăng nhập bằng SĐT không thể tự đổi SĐT. Vui lòng liên hệ quầy lễ tân để được hỗ trợ.");
        }
        if (next != null) {
            userRepository.findByPhone(next)
                    .filter(other -> !other.getId().equals(user.getId()))
                    .ifPresent(other -> {
                        throw new ResponseStatusException(HttpStatus.CONFLICT,
                                "Số điện thoại này đã được tài khoản khác sử dụng. Liên hệ quầy lễ tân nếu đây là số của bạn.");
                    });
        }
        user.setPhone(next);
        user.setPhoneVerified(false);
        user.setPhoneVerifiedAt(null);
    }

    // 3. Đổi mật khẩu cá nhân (PUT /api/users/change-password)
    @Transactional
    public void changePassword(String email, ChangePasswordRequest request) {
        User user = userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng!"));

        // Tài khoản đăng nhập bằng Google chưa có password_hash.
        // Báo lỗi nghiệp vụ rõ ràng thay vì truyền null vào BCrypt gây HTTP 500.
        if (user.getPassword() == null || user.getPassword().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tài khoản Google chưa có mật khẩu khởi tạo. Vui lòng thiết lập mật khẩu lần đầu."
            );
        }

        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu hiện tại không chính xác!");
        }

        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Xác nhận mật khẩu mới không khớp!");
        }

        if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới không được trùng với mật khẩu cũ!");
        }

        user.setPassword(passwordEncoder.encode(request.newPassword()));
        user.setMustChangePassword(false);
        userRepository.save(user);
    }

    // 3b. Thiết lập mật khẩu lần đầu cho tài khoản Google chưa có password (POST /api/users/set-password)
    @Transactional
    public void setInitialPassword(String loginId, SetPasswordRequest request) {
        User user = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng!"));

        if (user.hasPassword()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tài khoản đã có mật khẩu. Vui lòng sử dụng chức năng đổi mật khẩu."
            );
        }
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Xác nhận mật khẩu mới không khớp!");
        }
        user.setPassword(passwordEncoder.encode(request.newPassword()));
        user.setMustChangePassword(false);
        userRepository.save(user);
    }

     // 4. ADMIN: XEM DANH SÁCH USER (ĐÃ LỌC BỎ CÁC TRƯỜNG RIÊNG TƯ NHẠY CẢM)
    public List<UserManagementResponse> getAllUsersForAdmin(String role, String keyword) {
        List<User> users = userRepository.findAll();

        return users.stream()
                .filter(u -> {
                    if (role == null || role.isBlank()) return true;
                    String filterRole = role.trim().toUpperCase();
                    if (!filterRole.startsWith("ROLE_")) filterRole = "ROLE_" + filterRole;
                    return filterRole.equalsIgnoreCase(u.getRole());
                })
                .filter(u -> {
                    if (keyword == null || keyword.isBlank()) return true;
                    String kw = keyword.trim().toLowerCase();
                    return (u.getFullName() != null && u.getFullName().toLowerCase().contains(kw)) ||
                           (u.getEmail() != null && u.getEmail().toLowerCase().contains(kw)) ||
                           (u.getPhone() != null && u.getPhone().toLowerCase().contains(kw));
                })
                .map(u -> new UserManagementResponse(
                        u.getId(),
                        u.getFullName(),
                        u.getEmail(),
                        u.getRole(),
                        u.getStatus() != null ? u.getStatus() : "ACTIVE",
                        u.getPhone(),
                        u.getCreatedAt(),
                        u.getHeightCm(),
                        u.getWeightKg(),
                        u.getAvatarUrl()
                ))
                .toList();
    }

    // 5. ADMIN / STAFF: KHÓA / MỞ KHÓA USER
    @Transactional
    public UserManagementResponse updateUserStatus(Long id, UpdateUserStatusRequest request) {
        return updateUserStatus(id, request, null);
    }

    @Transactional
    public UserManagementResponse updateUserStatus(Long id, UpdateUserStatusRequest request, String actorLoginId) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng với ID: " + id));

        if (actorLoginId != null && !actorLoginId.isBlank()) {
            User actor = userRepository.findByLoginId(actorLoginId).orElse(null);
            if (actor != null) {
                if (actor.getId().equals(user.getId())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể tự khóa tài khoản của chính mình!");
                }
                boolean isAdmin = actor.getRole() != null && actor.getRole().toUpperCase().contains("ADMIN");
                boolean targetIsClient = user.getRole() != null && user.getRole().toUpperCase().contains("CLIENT");
                if (!isAdmin && !targetIsClient) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Lễ tân chỉ được khóa hoặc mở khóa tài khoản hội viên!");
                }
            }
        }

        if ("ROLE_ADMIN".equalsIgnoreCase(user.getRole())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể khóa tài khoản Quản trị viên (ADMIN)!");
        }

        user.setStatus(request.status().toUpperCase());
        User updated = userRepository.save(user);

        return new UserManagementResponse(
                updated.getId(),
                updated.getFullName(),
                updated.getEmail(),
                updated.getRole(),
                updated.getStatus(),
                updated.getPhone(),
                updated.getCreatedAt(),
                updated.getHeightCm(),
                updated.getWeightKg(),
                updated.getAvatarUrl()
        );
    }
}