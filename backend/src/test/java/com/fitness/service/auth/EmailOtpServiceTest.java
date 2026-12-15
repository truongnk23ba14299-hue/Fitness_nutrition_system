package com.fitness.service.auth;

import com.fitness.model.EmailOtpPurpose;
import com.fitness.model.EmailOtpToken;
import com.fitness.repository.EmailOtpTokenRepository;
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
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EmailOtpServiceTest {

    @Mock
    private EmailOtpTokenRepository tokenRepository;

    @Spy
    private PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    private EmailOtpService emailOtpService;

    @BeforeEach
    void setUp() {
        emailOtpService = new EmailOtpService(tokenRepository, passwordEncoder, 10, 60, 5, 5);
    }

    @Test
    @DisplayName("OTP-01: phát hành OTP sinh đúng 6 chữ số và lưu bản băm BCrypt (không lưu plaintext)")
    void issueOtp_generatesSixDigitsAndHashes() {
        when(tokenRepository.findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc("u@gmail.com", EmailOtpPurpose.REGISTER))
                .thenReturn(Optional.empty());
        when(tokenRepository.countByEmailIgnoreCaseAndPurposeAndCreatedAtAfter(eq("u@gmail.com"), eq(EmailOtpPurpose.REGISTER), any()))
                .thenReturn(0L);
        when(tokenRepository.findByEmailIgnoreCaseAndPurposeAndConsumedAtIsNull("u@gmail.com", EmailOtpPurpose.REGISTER))
                .thenReturn(List.of());
        when(tokenRepository.save(any(EmailOtpToken.class))).thenAnswer(inv -> inv.getArgument(0));

        EmailOtpService.IssuedOtp issued = emailOtpService.issueOtp("u@gmail.com", EmailOtpPurpose.REGISTER, "User", "pw-hash");

        assertThat(issued.rawOtp()).matches("^\\d{6}$");
        assertThat(issued.expiresInSeconds()).isEqualTo(600);
        assertThat(issued.resendCooldownSeconds()).isEqualTo(60);

        ArgumentCaptor<EmailOtpToken> captor = ArgumentCaptor.forClass(EmailOtpToken.class);
        verify(tokenRepository).save(captor.capture());
        EmailOtpToken saved = captor.getValue();
        assertThat(saved.getOtpHash()).isNotEqualTo(issued.rawOtp());
        assertThat(passwordEncoder.matches(issued.rawOtp(), saved.getOtpHash())).isTrue();
    }

    @Test
    @DisplayName("OTP-02: yêu cầu gửi lại trong vòng 60s -> 429")
    void issueOtp_withinCooldown_429() {
        EmailOtpToken recent = EmailOtpToken.builder()
                .email("u@gmail.com")
                .purpose(EmailOtpPurpose.REGISTER)
                .lastSentAt(LocalDateTime.now().minusSeconds(15))
                .build();
        when(tokenRepository.findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc("u@gmail.com", EmailOtpPurpose.REGISTER))
                .thenReturn(Optional.of(recent));

        assertThatThrownBy(() -> emailOtpService.issueOtp("u@gmail.com", EmailOtpPurpose.REGISTER, "User", "pw"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
    }

    @Test
    @DisplayName("OTP-03: vượt quá giới hạn gửi trong 1 giờ -> 429")
    void issueOtp_hourlyLimitExceeded_429() {
        when(tokenRepository.findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc("u@gmail.com", EmailOtpPurpose.REGISTER))
                .thenReturn(Optional.empty());
        when(tokenRepository.countByEmailIgnoreCaseAndPurposeAndCreatedAtAfter(eq("u@gmail.com"), eq(EmailOtpPurpose.REGISTER), any()))
                .thenReturn(5L);

        assertThatThrownBy(() -> emailOtpService.issueOtp("u@gmail.com", EmailOtpPurpose.REGISTER, "User", "pw"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
    }

    @Test
    @DisplayName("OTP-04: nhập sai tăng attemptCount; sai lần thứ 5 tự vô hiệu hóa token")
    void verifyAndConsume_wrongOtpIncrementsAndLocksOnFifthAttempt() {
        EmailOtpToken token = EmailOtpToken.builder()
                .id(1L)
                .email("u@gmail.com")
                .purpose(EmailOtpPurpose.REGISTER)
                .otpHash(passwordEncoder.encode("123456"))
                .attemptCount(4)
                .expiresAt(LocalDateTime.now().plusMinutes(5))
                .build();

        when(tokenRepository.findActiveForUpdate("u@gmail.com", EmailOtpPurpose.REGISTER))
                .thenReturn(List.of(token));
        when(tokenRepository.save(any(EmailOtpToken.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThatThrownBy(() -> emailOtpService.verifyAndConsume("u@gmail.com", EmailOtpPurpose.REGISTER, "000000"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Too many failed attempts");

        assertThat(token.getAttemptCount()).isEqualTo(5);
        assertThat(token.getConsumedAt()).isNotNull();
    }

    @Test
    @DisplayName("OTP-05: token hết hạn -> 400 và đánh dấu consumed")
    void verifyAndConsume_expired_400() {
        EmailOtpToken expired = EmailOtpToken.builder()
                .id(1L)
                .email("u@gmail.com")
                .purpose(EmailOtpPurpose.REGISTER)
                .otpHash(passwordEncoder.encode("123456"))
                .attemptCount(0)
                .expiresAt(LocalDateTime.now().minusSeconds(5))
                .build();

        when(tokenRepository.findActiveForUpdate("u@gmail.com", EmailOtpPurpose.REGISTER))
                .thenReturn(List.of(expired));
        when(tokenRepository.save(any(EmailOtpToken.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThatThrownBy(() -> emailOtpService.verifyAndConsume("u@gmail.com", EmailOtpPurpose.REGISTER, "123456"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("has expired");

        assertThat(expired.getConsumedAt()).isNotNull();
    }

    @Test
    @DisplayName("OTP-06: nhập đúng OTP -> tiêu thụ token và trả về token")
    void verifyAndConsume_validOtp_consumed() {
        EmailOtpToken token = EmailOtpToken.builder()
                .id(1L)
                .email("u@gmail.com")
                .purpose(EmailOtpPurpose.REGISTER)
                .otpHash(passwordEncoder.encode("654321"))
                .payloadFullName("Nguyen A")
                .attemptCount(0)
                .expiresAt(LocalDateTime.now().plusMinutes(5))
                .build();

        when(tokenRepository.findActiveForUpdate("u@gmail.com", EmailOtpPurpose.REGISTER))
                .thenReturn(List.of(token));
        when(tokenRepository.save(any(EmailOtpToken.class))).thenAnswer(inv -> inv.getArgument(0));

        EmailOtpToken consumed = emailOtpService.verifyAndConsume("u@gmail.com", EmailOtpPurpose.REGISTER, "654321");

        assertThat(consumed.getConsumedAt()).isNotNull();
        assertThat(consumed.getPayloadFullName()).isEqualTo("Nguyen A");
    }
}
