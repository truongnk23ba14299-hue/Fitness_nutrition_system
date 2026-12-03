package com.fitness.service;

import com.fitness.dto.MemberLookupResponse;
import com.fitness.dto.StaffResetPasswordResponse;
import com.fitness.model.Notification;
import com.fitness.model.User;
import com.fitness.repository.CheckInRepository;
import com.fitness.repository.NotificationRepository;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class StaffMemberServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private PackageEnrollmentRepository packageEnrollmentRepository;
    @Mock private CheckInRepository checkInRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private NotificationRepository notificationRepository;

    @InjectMocks
    private StaffMemberService staffMemberService;

    private User staff;
    private User client;

    @BeforeEach
    void setUp() {
        staff = User.builder().id(99L).email("staff@gym.com").role("ROLE_STAFF").build();
        client = User.builder()
                .id(10L)
                .fullName("Hội viên Test")
                .email("client@gym.com")
                .phone("0912345678")
                .phoneVerified(false)
                .role("ROLE_CLIENT")
                .status("ACTIVE")
                .build();

        when(userRepository.findByLoginId("staff@gym.com")).thenReturn(Optional.of(staff));
        when(passwordEncoder.encode(anyString())).thenReturn("$2a$10$hashedTempPassword");
        when(packageEnrollmentRepository.findByUserIdOrderByCreatedAtDesc(10L)).thenReturn(List.of());
        when(checkInRepository.findTopByUserIdOrderByCheckedInAtDesc(10L)).thenReturn(Optional.empty());
    }

    private static void assertStatus(Throwable ex, HttpStatus status) {
        assertThat(ex).isInstanceOf(ResponseStatusException.class);
        assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(status);
    }

    @Test
    @DisplayName("STF-01: resetMemberPassword_admin_rejected")
    void resetMemberPassword_admin_rejected() {
        User admin = User.builder().id(1L).fullName("Admin").role("ROLE_ADMIN").build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> staffMemberService.resetMemberPassword(1L, "staff@gym.com"))
                .satisfies(ex -> assertStatus(ex, HttpStatus.FORBIDDEN))
                .hasMessageContaining("Không thể cấp lại mật khẩu tài khoản Quản trị viên tại quầy.");
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("STF-02: resetMemberPassword_trainer_rejected")
    void resetMemberPassword_trainer_rejected() {
        User trainer = User.builder().id(2L).fullName("HLV A").role("ROLE_TRAINER").build();
        when(userRepository.findById(2L)).thenReturn(Optional.of(trainer));

        assertThatThrownBy(() -> staffMemberService.resetMemberPassword(2L, "staff@gym.com"))
                .satisfies(ex -> assertStatus(ex, HttpStatus.FORBIDDEN))
                .hasMessageContaining("Lễ tân chỉ được cấp lại mật khẩu cho hội viên!");
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("STF-03: resetMemberPassword_client_returnsTempPassword")
    void resetMemberPassword_client_returnsTempPassword() {
        when(userRepository.findById(10L)).thenReturn(Optional.of(client));

        StaffResetPasswordResponse res = staffMemberService.resetMemberPassword(10L, "staff@gym.com");

        assertThat(res.temporaryPassword()).isNotBlank();
        assertThat(client.getPassword()).isEqualTo("$2a$10$hashedTempPassword");
        assertThat(client.isMustChangePassword()).isTrue();
        verify(userRepository).save(client);
    }

    @Test
    @DisplayName("STF-04: verifyPhone_noPhone_rejected")
    void verifyPhone_noPhone_rejected() {
        client.setPhone(null);
        when(userRepository.findById(10L)).thenReturn(Optional.of(client));

        assertThatThrownBy(() -> staffMemberService.verifyPhone(10L))
                .satisfies(ex -> assertStatus(ex, HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Hội viên chưa có số điện thoại");
    }

    @Test
    @DisplayName("STF-05: verifyPhone_valid_marksVerified")
    void verifyPhone_valid_marksVerified() {
        when(userRepository.findById(10L)).thenReturn(Optional.of(client));

        MemberLookupResponse res = staffMemberService.verifyPhone(10L);

        assertThat(res.getPhoneVerified()).isTrue();
        assertThat(client.hasVerifiedPhone()).isTrue();
        verify(userRepository).save(client);
    }

    @Test
    @DisplayName("STF-06: reclaimPhone_verifiedOnOtherAccount_rejected")
    void reclaimPhone_verifiedOnOtherAccount_rejected() {
        User otherHolder = User.builder()
                .id(20L)
                .fullName("Chủ Cũ")
                .email("other@gym.com")
                .phone("0987654321")
                .phoneVerified(true)
                .build();
        when(userRepository.findById(10L)).thenReturn(Optional.of(client));
        when(userRepository.findByPhone("0987654321")).thenReturn(Optional.of(otherHolder));

        assertThatThrownBy(() -> staffMemberService.reclaimPhone(10L, "0987654321"))
                .satisfies(ex -> assertStatus(ex, HttpStatus.CONFLICT))
                .hasMessageContaining("Không thể thu hồi.");
    }

    @Test
    @DisplayName("STF-07: reclaimPhone_unverified_movedToOwner")
    void reclaimPhone_unverified_movedToOwner() {
        User oldHolder = User.builder()
                .id(20L)
                .fullName("Người Giữ Tạm")
                .email("old@gym.com")
                .phone("0987654321")
                .phoneVerified(false)
                .build();
        when(userRepository.findById(10L)).thenReturn(Optional.of(client));
        when(userRepository.findByPhone("0987654321")).thenReturn(Optional.of(oldHolder));

        MemberLookupResponse res = staffMemberService.reclaimPhone(10L, "0987654321");

        assertThat(oldHolder.getPhone()).isNull();
        assertThat(res.getPhone()).isEqualTo("0987654321");
        assertThat(res.getPhoneVerified()).isTrue();
        verify(notificationRepository).save(any(Notification.class));
    }

    @Test
    @DisplayName("STF-08: getMemberMembership_noEnrollment")
    void getMemberMembership_noEnrollment() {
        when(userRepository.findById(10L)).thenReturn(Optional.of(client));
        when(packageEnrollmentRepository.findByUserIdOrderByCreatedAtDesc(10L)).thenReturn(List.of());

        MemberLookupResponse res = staffMemberService.getMemberMembership(10L);

        assertThat(res.getPackageTitle()).isEqualTo("Chưa đăng ký gói tập");
        assertThat(res.isCanCheckIn()).isFalse();
    }
}