package com.fitness.service;

import com.fitness.config.JwtTokenProvider;
import com.fitness.dto.LoginResponse;
import com.fitness.dto.OtpSentResponse;
import com.fitness.dto.RegisterOtpRequest;
import com.fitness.dto.RegisterVerifyOtpRequest;
import com.fitness.model.EmailOtpPurpose;
import com.fitness.model.EmailOtpToken;
import com.fitness.model.User;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RegisterServiceTest {

    @Mock private UserRepository userRepository;
    @Spy  private PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    @Mock private JwtTokenProvider jwtTokenProvider;
    @Spy  private DisposableEmailChecker disposableEmailChecker = new DisposableEmailChecker();
    @Mock private EmailOtpService emailOtpService;
    @Mock private EmailService emailService;

    private RegisterService registerService;

    @BeforeEach
    void setUp() {
        registerService = new RegisterService(
                userRepository,
                passwordEncoder,
                jwtTokenProvider,
                disposableEmailChecker,
                emailOtpService,
                emailService
        );
    }

    @Test
    @DisplayName("REG-01: mật khẩu xác nhận không khớp -> 400")
    void requestOtp_passwordMismatch_400() {
        RegisterOtpRequest req = new RegisterOtpRequest("Nguyen A", "a@gmail.com", "123456", "654321");

        assertThatThrownBy(() -> registerService.requestRegistrationOtp(req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Mật khẩu xác nhận không khớp!");
    }

    @Test
    @DisplayName("REG-02: email rác (disposable) -> bị chặn 400")
    void requestOtp_disposableEmail_400() {
        RegisterOtpRequest req = new RegisterOtpRequest("Nguyen A", "spam@mailinator.com", "123456", "123456");

        assertThatThrownBy(() -> registerService.requestRegistrationOtp(req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Không hỗ trợ email tạm thời");
    }

    @Test
    @DisplayName("REG-03: Email đã tồn tại (không phân biệt hoa thường) -> 409")
    void requestOtp_emailExistsIgnoreCase_409() {
        when(userRepository.existsByEmailIgnoreCase("a@gmail.com")).thenReturn(true);
        RegisterOtpRequest req = new RegisterOtpRequest("Nguyen A", "A@Gmail.COM", "123456", "123456");

        assertThatThrownBy(() -> registerService.requestRegistrationOtp(req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    @DisplayName("REG-04: gửi OTP hợp lệ -> băm mật khẩu, phát OTP, gửi mail và CHƯA lưu vào bảng users")
    void requestOtp_valid_sendsEmailWithoutCreatingUser() {
        when(userRepository.existsByEmailIgnoreCase("member@gmail.com")).thenReturn(false);
        when(emailOtpService.getExpireMinutes()).thenReturn(10);
        when(emailOtpService.issueOtp(eq("member@gmail.com"), eq(EmailOtpPurpose.REGISTER), eq("Nguyen A"), any()))
                .thenReturn(new EmailOtpService.IssuedOtp("482910", 600, 60));

        RegisterOtpRequest req = new RegisterOtpRequest("  Nguyen A ", " Member@Gmail.com ", "123456", "123456");
        OtpSentResponse res = registerService.requestRegistrationOtp(req);

        assertThat(res.email()).isEqualTo("member@gmail.com");
        assertThat(res.expiresInSeconds()).isEqualTo(600);
        assertThat(res.resendCooldownSeconds()).isEqualTo(60);

        ArgumentCaptor<String> pwCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailOtpService).issueOtp(eq("member@gmail.com"), eq(EmailOtpPurpose.REGISTER), eq("Nguyen A"), pwCaptor.capture());
        assertThat(passwordEncoder.matches("123456", pwCaptor.getValue())).isTrue();

        verify(emailService).sendRegistrationOtp("member@gmail.com", "Nguyen A", "482910", 10);
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("REG-05: xác minh OTP thành công -> tạo User với emailVerified=true, role=ROLE_CLIENT, trả JWT")
    void verifyOtp_valid_createsVerifiedUserAndReturnsJwt() {
        String encodedPw = passwordEncoder.encode("123456");
        EmailOtpToken token = EmailOtpToken.builder()
                .email("member@gmail.com")
                .purpose(EmailOtpPurpose.REGISTER)
                .payloadFullName("Nguyen A")
                .payloadPasswordHash(encodedPw)
                .consumedAt(LocalDateTime.now())
                .build();

        when(emailOtpService.verifyAndConsume("member@gmail.com", EmailOtpPurpose.REGISTER, "482910"))
                .thenReturn(token);
        when(userRepository.existsByEmailIgnoreCase("member@gmail.com")).thenReturn(false);
        when(userRepository.existsByUsernameIgnoreCase("member")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(55L);
            return u;
        });
        when(jwtTokenProvider.generateToken(any())).thenReturn("reg-jwt");

        LoginResponse res = registerService.verifyRegistrationOtp(new RegisterVerifyOtpRequest("Member@Gmail.com", "482910"));

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User saved = captor.getValue();

        assertThat(saved.getEmail()).isEqualTo("member@gmail.com");
        assertThat(saved.hasVerifiedEmail()).isTrue();
        assertThat(saved.getEmailVerifiedAt()).isNotNull();
        assertThat(saved.getPhone()).isNull();
        assertThat(saved.hasVerifiedPhone()).isFalse();
        assertThat(saved.getAuthProvider()).isEqualTo("LOCAL");
        assertThat(saved.getRole()).isEqualTo("ROLE_CLIENT");
        assertThat(saved.getPassword()).isEqualTo(encodedPw);
        assertThat(res.getAccessToken()).isEqualTo("reg-jwt");
        assertThat(res.getUser().getEmailVerified()).isTrue();
    }
}
