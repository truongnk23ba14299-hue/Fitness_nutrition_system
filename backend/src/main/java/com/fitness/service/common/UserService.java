package com.fitness.service.common;

import com.fitness.dto.auth.ChangePasswordRequest;
import com.fitness.dto.auth.SetPasswordRequest;
import com.fitness.dto.admin.AdminCreateUserRequest;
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
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found!"));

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
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found!"));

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
                    "Phone-registered accounts cannot change their phone number directly. Please contact the front desk.");
        }
        if (next != null) {
            userRepository.findByPhone(next)
                    .filter(other -> !other.getId().equals(user.getId()))
                    .ifPresent(other -> {
                        throw new ResponseStatusException(HttpStatus.CONFLICT,
                                "This phone number is already used by another account. Contact the front desk if it belongs to you.");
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
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found!"));

        // Tài khoản đăng nhập bằng Google chưa có password_hash.
        // Báo lỗi nghiệp vụ rõ ràng thay vì truyền null vào BCrypt gây HTTP 500.
        if (user.getPassword() == null || user.getPassword().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Google accounts do not have a password yet. Please set an initial password first."
            );
        }

        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect!");
        }

        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password confirmation does not match!");
        }

        if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password cannot be the same as the current password!");
        }

        user.setPassword(passwordEncoder.encode(request.newPassword()));
        user.setMustChangePassword(false);
        userRepository.save(user);
    }

    // 3b. Thiết lập mật khẩu lần đầu cho tài khoản Google chưa có password (POST /api/users/set-password)
    @Transactional
    public void setInitialPassword(String loginId, SetPasswordRequest request) {
        User user = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found!"));

        if (user.hasPassword()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Account already has a password. Please use Change password."
            );
        }
        if (!request.newPassword().equals(request.confirmPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password confirmation does not match!");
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
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found with ID: " + id));

        if (actorLoginId != null && !actorLoginId.isBlank()) {
            User actor = userRepository.findByLoginId(actorLoginId).orElse(null);
            if (actor != null) {
                if (actor.getId().equals(user.getId())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot lock your own account!");
                }
                boolean isAdmin = actor.getRole() != null && actor.getRole().toUpperCase().contains("ADMIN");
                boolean targetIsClient = user.getRole() != null && user.getRole().toUpperCase().contains("CLIENT");
                if (!isAdmin && !targetIsClient) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Front desk staff can only lock or unlock member accounts!");
                }
            }
        }

        if ("ROLE_ADMIN".equalsIgnoreCase(user.getRole())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot lock an Administrator (ADMIN) account!");
        }

        user.setStatus(request.status().toUpperCase());
        User updated = userRepository.save(user);
        return toManagementResponse(updated);
    }

    // 6. ADMIN: CẬP NHẬT TOÀN BỘ THÔNG TIN, TÀI KHOẢN & MẬT KHẨU USER
    @Transactional
    public UserManagementResponse updateUserByAdmin(Long id, AdminUpdateUserRequest request, String actorLoginId) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found with ID: " + id));

        User actor = (actorLoginId != null && !actorLoginId.isBlank())
                ? userRepository.findByLoginId(actorLoginId).orElse(null)
                : null;

        String normalizedRole = normalizeRole(request.role());

        String normalizedStatus = request.status().trim().toUpperCase(Locale.ROOT);
        if (!Set.of("ACTIVE", "LOCKED").contains(normalizedStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status must be ACTIVE or LOCKED!");
        }

        if (actor != null && actor.getId().equals(user.getId())) {
            if ("LOCKED".equals(normalizedStatus)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot lock your own account!");
            }
            if (!"ROLE_ADMIN".equals(normalizedRole)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot downgrade your own Admin role!");
            }
        }
        if ("ROLE_ADMIN".equals(normalizedRole) && "LOCKED".equals(normalizedStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot lock an Administrator (ADMIN) account!");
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
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Account must have at least an email, username, or phone number!");
        }

        ensureLoginIdsAvailable(nextEmail, nextUsername, nextPhone, id);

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
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password must be at least 6 characters!");
            }
            user.setPassword(passwordEncoder.encode(rawPass));
        }

        if (request.mustChangePassword() != null) {
            user.setMustChangePassword(request.mustChangePassword());
        }

        return toManagementResponse(userRepository.save(user));
    }

    // 7. ADMIN: TẠO TÀI KHOẢN MỚI
    @Transactional
    public UserManagementResponse createUserByAdmin(AdminCreateUserRequest request) {
        String role = normalizeRole(request.role());
        String email = isBlank(request.email()) ? null : request.email().trim().toLowerCase(Locale.ROOT);
        String username = isBlank(request.username()) ? null : request.username().trim();
        String phone = isBlank(request.phone()) ? null : PhoneNumbers.requireValid(request.phone());

        // JWT lấy email hoặc SĐT làm định danh, nên chỉ có username thì không đăng nhập được
        if (email == null && phone == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter an email or a phone number!");
        }
        ensureLoginIdsAvailable(email, username, phone, null);

        User user = User.builder()
                .fullName(request.fullName().trim())
                .email(email)
                .username(username)
                .phone(phone)
                .role(role)
                .password(passwordEncoder.encode(request.password()))
                .mustChangePassword(Boolean.TRUE.equals(request.mustChangePassword()))
                .build();
        return toManagementResponse(userRepository.save(user));
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String normalizeRole(String rawRole) {
        String role = rawRole.trim().toUpperCase(Locale.ROOT);
        if (!role.startsWith("ROLE_")) {
            role = "ROLE_" + role;
        }
        if (!Set.of("ROLE_CLIENT", "ROLE_TRAINER", "ROLE_STAFF", "ROLE_ADMIN").contains(role)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid role!");
        }
        return role;
    }

    /** Email, username và SĐT không được trùng tài khoản khác. userId = null khi tạo mới. */
    private void ensureLoginIdsAvailable(String email, String username, String phone, Long userId) {
        if (email != null) {
            userRepository.findByEmailIgnoreCase(email)
                    .filter(other -> !other.getId().equals(userId))
                    .ifPresent(other -> {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "This email is already in use by another account!");
                    });
        }
        if (username != null) {
            userRepository.findByUsernameIgnoreCase(username)
                    .filter(other -> !other.getId().equals(userId))
                    .ifPresent(other -> {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "This username already exists!");
                    });
        }
        if (phone != null) {
            userRepository.findByPhone(phone)
                    .filter(other -> !other.getId().equals(userId))
                    .ifPresent(other -> {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "This phone number is already used by another account!");
                    });
        }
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