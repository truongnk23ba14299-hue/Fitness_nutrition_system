package com.fitness.service.common;

import com.fitness.dto.auth.ChangePasswordRequest;
import com.fitness.dto.auth.SetPasswordRequest;
import com.fitness.dto.admin.AdminUpdateUserRequest;
import com.fitness.dto.admin.UpdateUserStatusRequest;
import com.fitness.dto.admin.UserManagementResponse;
import com.fitness.dto.common.UpdateProfileRequest;
import com.fitness.dto.common.UserProfileResponse;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.User;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.UserRepository;
import com.fitness.service.util.PhoneNumbers;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Set;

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
                user.hasVerifiedEmail(),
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
                updatedUser.hasVerifiedEmail(),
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

         // 4. ADMIN: XEM DANH SÁCH USER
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
                           (u.getActualUsername() != null && u.getActualUsername().toLowerCase().contains(kw)) ||
                           (u.getPhone() != null && u.getPhone().toLowerCase().contains(kw));
                })
                .map(this::toManagementResponse)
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
        return toManagementResponse(updated);
    }

    // 6. ADMIN: CẬP NHẬT TOÀN BỘ THÔNG TIN, TÀI KHOẢN & MẬT KHẨU USER
    @Transactional
    public UserManagementResponse updateUserByAdmin(Long id, AdminUpdateUserRequest request, String actorLoginId) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng với ID: " + id));

        User actor = (actorLoginId != null && !actorLoginId.isBlank())
                ? userRepository.findByLoginId(actorLoginId).orElse(null)
                : null;

        String normalizedRole = request.role().trim().toUpperCase(Locale.ROOT);
        if (!normalizedRole.startsWith("ROLE_")) {
            normalizedRole = "ROLE_" + normalizedRole;
        }
        if (!Set.of("ROLE_CLIENT", "ROLE_TRAINER", "ROLE_STAFF", "ROLE_ADMIN").contains(normalizedRole)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vai trò không hợp lệ!");
        }

        String normalizedStatus = request.status().trim().toUpperCase(Locale.ROOT);
        if (!Set.of("ACTIVE", "LOCKED").contains(normalizedStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái chỉ có thể là ACTIVE hoặc LOCKED!");
        }

        if (actor != null && actor.getId().equals(user.getId())) {
            if ("LOCKED".equals(normalizedStatus)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể tự khóa tài khoản của chính mình!");
            }
            if (!"ROLE_ADMIN".equals(normalizedRole)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể tự hạ quyền Admin của chính mình!");
            }
        }
        if ("ROLE_ADMIN".equals(normalizedRole) && "LOCKED".equals(normalizedStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể khóa tài khoản Quản trị viên (ADMIN)!");
        }

        String nextEmail = (request.email() == null || request.email().isBlank())
                ? null
                : request.email().trim().toLowerCase(Locale.ROOT);
        String nextUsername = (request.username() == null || request.username().isBlank())
                ? null
                : request.username().trim();
        String nextPhone = (request.phone() == null || request.phone().isBlank())
                ? null
                : PhoneNumbers.requireValid(request.phone());

        if (nextEmail == null && nextPhone == null && nextUsername == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tài khoản phải có ít nhất Email, Username hoặc Số điện thoại!");
        }

        if (nextEmail != null) {
            userRepository.findByEmailIgnoreCase(nextEmail)
                    .filter(other -> !other.getId().equals(id))
                    .ifPresent(other -> {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Email này đã được tài khoản khác sử dụng!");
                    });
        }
        if (nextUsername != null) {
            userRepository.findByUsernameIgnoreCase(nextUsername)
                    .filter(other -> !other.getId().equals(id))
                    .ifPresent(other -> {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên tài khoản (username) này đã tồn tại!");
                    });
        }
        if (nextPhone != null) {
            userRepository.findByPhone(nextPhone)
                    .filter(other -> !other.getId().equals(id))
                    .ifPresent(other -> {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Số điện thoại này đã được tài khoản khác sử dụng!");
                    });
        }

        user.setFullName(request.fullName().trim());
        user.setUsername(nextUsername);
        user.setEmail(nextEmail);
        user.setPhone(nextPhone);
        user.setRole(normalizedRole);
        user.setStatus(normalizedStatus);
        user.setAddress(request.address() == null || request.address().isBlank() ? null : request.address().trim());
        user.setGender(request.gender() == null || request.gender().isBlank() ? null : request.gender().trim().toUpperCase(Locale.ROOT));
        user.setDateOfBirth(request.dateOfBirth());
        user.setHeightCm(request.heightCm());
        user.setWeightKg(request.weightKg());
        user.setAvatarUrl(request.avatarUrl() == null || request.avatarUrl().isBlank() ? null : request.avatarUrl().trim());
        user.setMedicalNote(request.medicalNote() == null || request.medicalNote().isBlank() ? null : request.medicalNote().trim());

        if (request.phoneVerified() != null) {
            boolean verified = Boolean.TRUE.equals(request.phoneVerified()) && nextPhone != null;
            user.setPhoneVerified(verified);
            if (verified && user.getPhoneVerifiedAt() == null) {
                user.setPhoneVerifiedAt(LocalDateTime.now());
            } else if (!verified) {
                user.setPhoneVerifiedAt(null);
            }
        }

        if (request.newPassword() != null && !request.newPassword().isBlank()) {
            String rawPass = request.newPassword().trim();
            if (rawPass.length() < 6) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới phải có ít nhất 6 ký tự!");
            }
            user.setPassword(passwordEncoder.encode(rawPass));
        }

        if (request.mustChangePassword() != null) {
            user.setMustChangePassword(request.mustChangePassword());
        }

        return toManagementResponse(userRepository.save(user));
    }

    private UserManagementResponse toManagementResponse(User u) {
        return new UserManagementResponse(
                u.getId(),
                u.getFullName(),
                u.getEmail(),
                u.getRole(),
                u.getStatus() != null ? u.getStatus() : "ACTIVE",
                u.getPhone(),
                u.getCreatedAt(),
                u.getHeightCm(),
                u.getWeightKg(),
                u.getAvatarUrl(),
                u.getActualUsername(),
                u.getAddress(),
                u.getGender(),
                u.getDateOfBirth(),
                u.getMedicalNote(),
                u.hasVerifiedPhone(),
                u.getAuthProvider(),
                u.isMustChangePassword()
        );
    }
}