package com.fitness.service.auth;

import com.fitness.dto.auth.ForgotPasswordOtpRequest;
import com.fitness.dto.auth.OtpSentResponse;
import com.fitness.dto.auth.ResetPasswordOtpRequest;
import com.fitness.model.EmailOtpPurpose;
import com.fitness.model.EmailOtpToken;
import com.fitness.model.User;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    @Mock private UserRepository userRepository;
    @Spy  private PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    @Spy  private DisposableEmailChecker disposableEmailChecker = new DisposableEmailChecker();
    @Mock private EmailOtpService emailOtpService;
    @Mock private EmailService emailService;

    private PasswordResetService passwordResetService;

    @BeforeEach
    void setUp() {
        passwordResetService = new PasswordResetService(
                userRepository,
                passwordEncoder,
                disposableEmailChecker,
                emailOtpService,
                emailService
        );
    }

    @Test
    @DisplayName("PWD-01: email chưa đăng ký -> vẫn trả 200 trung lập (chống dò email) và không gửi mail")
    void requestOtp_unknownEmail_neutralResponseWithoutSendingMail() {
        when(userRepository.findByEmailIgnoreCase("unknown@gmail.com")).thenReturn(Optional.empty());
        when(emailOtpService.getExpireMinutes()).thenReturn(10);
        when(emailOtpService.getResendCooldownSeconds()).thenReturn(60);

        OtpSentResponse res = passwordResetService.requestPasswordResetOtp(
                new ForgotPasswordOtpRequest("Unknown@Gmail.com"));

        assertThat(res.email()).isEqualTo("unknown@gmail.com");
        assertThat(res.message()).contains("If this email is registered");
        verify(emailOtpService, never()).issueOtp(any(), any(), any(), any());
        verify(emailService, never()).sendPasswordResetOtp(anyString(), anyString(), anyString(), anyInt());
    }

    @Test
    @DisplayName("PWD-02: tài khoản bị khóa -> không gửi OTP")
    void requestOtp_lockedUser_noMailSent() {
        User locked = User.builder().id(1L).email("locked@gmail.com").status("LOCKED").build();
        when(userRepository.findByEmailIgnoreCase("locked@gmail.com")).thenReturn(Optional.of(locked));
        when(emailOtpService.getExpireMinutes()).thenReturn(10);
        when(emailOtpService.getResendCooldownSeconds()).thenReturn(60);

        passwordResetService.requestPasswordResetOtp(new ForgotPasswordOtpRequest("locked@gmail.com"));

        verify(emailOtpService, never()).issueOtp(any(), any(), any(), any());
        verify(emailService, never()).sendPasswordResetOtp(anyString(), anyString(), anyString(), anyInt());
    }

    @Test
    @DisplayName("PWD-03: email hợp lệ & ACTIVE -> phát OTP và gửi email")
    void requestOtp_activeUser_sendsOtp() {
        User active = User.builder().id(1L).fullName("Minh").email("minh@gmail.com").status("ACTIVE").build();
        when(userRepository.findByEmailIgnoreCase("minh@gmail.com")).thenReturn(Optional.of(active));
        when(emailOtpService.issueOtp("minh@gmail.com", EmailOtpPurpose.RESET_PASSWORD, "Minh", null))
                .thenReturn(new EmailOtpService.IssuedOtp("112233", 600, 60));
        when(emailOtpService.getExpireMinutes()).thenReturn(10);

        OtpSentResponse res = passwordResetService.requestPasswordResetOtp(new ForgotPasswordOtpRequest("minh@gmail.com"));

        assertThat(res.expiresInSeconds()).isEqualTo(600);
        verify(emailService).sendPasswordResetOtp("minh@gmail.com", "Minh", "112233", 10);
    }

    @Test
    @DisplayName("PWD-04: reset mật khẩu cho tài khoản Google -> đặt password mới, giữ nguyên googleId")
    void resetPassword_googleUser_updatesPasswordAndKeepsGoogleId() {
        User googleUser = User.builder()
                .id(7L)
                .fullName("Google User")
                .email("g@gmail.com")
                .googleId("gid-777")
                .authProvider("GOOGLE")
                .password(null)
                .mustChangePassword(true)
                .emailVerified(false)
                .status("ACTIVE")
                .build();

        when(emailOtpService.verifyAndConsume("g@gmail.com", EmailOtpPurpose.RESET_PASSWORD, "998877"))
                .thenReturn(EmailOtpToken.builder().build());
        when(userRepository.findByEmailIgnoreCase("g@gmail.com")).thenReturn(Optional.of(googleUser));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        Map<String, String> res = passwordResetService.resetPassword(
                new ResetPasswordOtpRequest("g@gmail.com", "998877", "newpass123", "newpass123"));

        assertThat(res.get("message")).contains("successful");
        assertThat(passwordEncoder.matches("newpass123", googleUser.getPassword())).isTrue();
        assertThat(googleUser.getGoogleId()).isEqualTo("gid-777");
        assertThat(googleUser.isMustChangePassword()).isFalse();
        assertThat(googleUser.hasVerifiedEmail()).isTrue();
    }

    @Test
    @DisplayName("PWD-05: xác nhận mật khẩu mới không khớp -> 400")
    void resetPassword_confirmMismatch_400() {
        assertThatThrownBy(() -> passwordResetService.resetPassword(
                new ResetPasswordOtpRequest("a@gmail.com", "123456", "new123", "diff123")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
