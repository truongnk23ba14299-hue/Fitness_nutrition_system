package com.fitness.service.common;

import com.fitness.dto.auth.ChangePasswordRequest;
import com.fitness.dto.auth.SetPasswordRequest;
import com.fitness.dto.common.UpdateProfileRequest;
import com.fitness.dto.admin.AdminCreateUserRequest;
import com.fitness.dto.admin.UpdateUserStatusRequest;
import com.fitness.dto.admin.UserManagementResponse;
import com.fitness.model.User;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private PackageEnrollmentRepository enrollmentRepository;
    @Mock private PasswordEncoder passwordEncoder;

    @InjectMocks
    private UserService userService;

    @Test
    @DisplayName("USR-01: đổi mật khẩu với mật khẩu hiện tại sai -> 400")
    void changePassword_wrongCurrent_400() {
        User u = User.builder().id(1L).email("a@fit.vn").password("hash").build();
        when(userRepository.findByLoginId("a@fit.vn")).thenReturn(Optional.of(u));
        when(passwordEncoder.matches("wrong", "hash")).thenReturn(false);

        assertThatThrownBy(() -> userService.changePassword("a@fit.vn", new ChangePasswordRequest("wrong", "new123", "new123")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Current password is incorrect!");
    }

    @Test
    @DisplayName("USR-02: mật khẩu mới trùng mật khẩu cũ -> 400")
    void changePassword_sameAsOld_400() {
        User u = User.builder().id(1L).email("a@fit.vn").password("hash").build();
        when(userRepository.findByLoginId("a@fit.vn")).thenReturn(Optional.of(u));
        when(passwordEncoder.matches("old123", "hash")).thenReturn(true);

        assertThatThrownBy(() -> userService.changePassword("a@fit.vn", new ChangePasswordRequest("old123", "old123", "old123")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("New password cannot be the same as the current password!");
    }

    @Test
    @DisplayName("USR-03: xác nhận mật khẩu mới không khớp -> 400")
    void changePassword_confirmMismatch_400() {
        User u = User.builder().id(1L).email("a@fit.vn").password("hash").build();
        when(userRepository.findByLoginId("a@fit.vn")).thenReturn(Optional.of(u));
        when(passwordEncoder.matches("old123", "hash")).thenReturn(true);

        assertThatThrownBy(() -> userService.changePassword("a@fit.vn", new ChangePasswordRequest("old123", "new123", "diff123")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("New password confirmation does not match!");
    }

    @Test
    @DisplayName("USR-04: tài khoản Google chưa có mật khẩu gọi changePassword -> 400")
    void changePassword_googleNoPassword_400() {
        User u = User.builder().id(1L).email("g@fit.vn").password(null).authProvider("GOOGLE").build();
        when(userRepository.findByLoginId("g@fit.vn")).thenReturn(Optional.of(u));

        assertThatThrownBy(() -> userService.changePassword("g@fit.vn", new ChangePasswordRequest("old", "new123", "new123")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Google accounts do not have a password yet");
    }

    @Test
    @DisplayName("USR-05: user đã có mật khẩu gọi setInitialPassword -> 400")
    void setInitialPassword_alreadyHasPassword_400() {
        User u = User.builder().id(1L).email("a@fit.vn").password("hash").build();
        when(userRepository.findByLoginId("a@fit.vn")).thenReturn(Optional.of(u));

        assertThatThrownBy(() -> userService.setInitialPassword("a@fit.vn", new SetPasswordRequest("new123", "new123")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Account already has a password");
    }

    @Test
    @DisplayName("USR-06: đổi sang SĐT đã thuộc user khác -> 409")
    void updateProfile_phoneTakenByOther_409() {
        User me = User.builder().id(1L).email("me@fit.vn").phone("0900000001").build();
        User other = User.builder().id(2L).phone("0912345678").build();

        when(userRepository.findByLoginId("me@fit.vn")).thenReturn(Optional.of(me));
        when(userRepository.findByPhone("0912345678")).thenReturn(Optional.of(other));

        UpdateProfileRequest req = new UpdateProfileRequest("Me", "0912345678", null, null, null, null);

        assertThatThrownBy(() -> userService.updateProfile("me@fit.vn", req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.CONFLICT))
                .hasMessageContaining("This phone number is already used by another account");
    }

    @Test
    @DisplayName("USR-07: tài khoản đăng ký bằng SĐT (không email) tự đổi SĐT -> 400")
    void updateProfile_phoneAccountChangePhone_rejected() {
        User phoneUser = User.builder().id(1L).email(null).phone("0900000001").build();
        when(userRepository.findByLoginId("0900000001")).thenReturn(Optional.of(phoneUser));

        UpdateProfileRequest req = new UpdateProfileRequest("Phone User", "0912345678", null, null, null, null);

        assertThatThrownBy(() -> userService.updateProfile("0900000001", req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Phone-registered accounts cannot change their phone number directly");
    }

    @Test
    @DisplayName("USR-08: khóa tài khoản ADMIN -> bị từ chối")
    void updateUserStatus_lockAdmin_rejected() {
        User admin = User.builder().id(99L).role("ROLE_ADMIN").status("ACTIVE").build();
        when(userRepository.findById(99L)).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> userService.updateUserStatus(99L, new UpdateUserStatusRequest("LOCKED")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Cannot lock an Administrator (ADMIN) account!");
    }

    @Test
    @DisplayName("USR-09: Admin tự khóa chính mình -> bị từ chối")
    void updateUserStatus_lockSelf_rejected() {
        User admin = User.builder().id(1L).email("admin@fit.vn").role("ROLE_ADMIN").status("ACTIVE").build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));
        when(userRepository.findByLoginId("admin@fit.vn")).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> userService.updateUserStatus(1L, new UpdateUserStatusRequest("LOCKED"), "admin@fit.vn"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("You cannot lock your own account!");
    }

    @Test
    @DisplayName("USR-10: STAFF khóa tài khoản TRAINER -> 403")
    void updateUserStatus_staffLockTrainer_rejected() {
        User staff = User.builder().id(1L).email("staff@fit.vn").role("ROLE_STAFF").build();
        User trainer = User.builder().id(2L).role("ROLE_TRAINER").status("ACTIVE").build();

        when(userRepository.findById(2L)).thenReturn(Optional.of(trainer));
        when(userRepository.findByLoginId("staff@fit.vn")).thenReturn(Optional.of(staff));

        assertThatThrownBy(() -> userService.updateUserStatus(2L, new UpdateUserStatusRequest("LOCKED"), "staff@fit.vn"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("Front desk staff can only lock or unlock member accounts!");
    }

    // ===== createUserByAdmin =====
    private static AdminCreateUserRequest newUser(String email, String phone, String role) {
        return new AdminCreateUserRequest(" New User ", "new.user", email, phone, role, "secret1", true);
    }

    @Test
    @DisplayName("USR-11: admin tạo tài khoản -> mật khẩu được băm, email/SĐT/role được chuẩn hóa")
    void createUserByAdmin_ok() {
        when(passwordEncoder.encode("secret1")).thenReturn("hashed");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        UserManagementResponse res = userService.createUserByAdmin(newUser(" New@Fit.VN ", "+84912345678", "staff"));

        assertThat(res.fullName()).isEqualTo("New User");
        assertThat(res.email()).isEqualTo("new@fit.vn");
        assertThat(res.phone()).isEqualTo("0912345678");
        assertThat(res.role()).isEqualTo("ROLE_STAFF");
        assertThat(res.status()).isEqualTo("ACTIVE");
        assertThat(res.mustChangePassword()).isTrue();
        verify(userRepository).save(org.mockito.ArgumentMatchers.argThat(u -> "hashed".equals(u.getPassword())));
    }

    @Test
    @DisplayName("USR-12: tạo tài khoản không có email lẫn SĐT -> 400")
    void createUserByAdmin_noLoginId_400() {
        assertThatThrownBy(() -> userService.createUserByAdmin(newUser(" ", null, "CLIENT")))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Please enter an email or a phone number");
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("USR-13: tạo tài khoản trùng email -> 409, role sai -> 400")
    void createUserByAdmin_duplicateOrInvalidRole() {
        when(userRepository.findByEmailIgnoreCase("a@fit.vn"))
                .thenReturn(Optional.of(User.builder().id(1L).email("a@fit.vn").build()));

        assertThatThrownBy(() -> userService.createUserByAdmin(newUser("a@fit.vn", null, "CLIENT")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        assertThatThrownBy(() -> userService.createUserByAdmin(newUser("b@fit.vn", null, "OWNER")))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Invalid role");
        verify(userRepository, never()).save(any());
    }
}
