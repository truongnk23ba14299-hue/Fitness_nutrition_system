package com.fitness.service.auth;

import com.fitness.dto.auth.RegisterOtpRequest;
import com.fitness.dto.auth.RegisterVerifyOtpRequest;
import com.fitness.model.EmailOtpPurpose;
import com.fitness.model.EmailOtpToken;
import com.fitness.repository.EmailOtpTokenRepository;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;

@SpringBootTest(properties = {
        "app.google.client-id=test-google-client-id"
})
@Testcontainers
class RegisterServiceIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private RegisterService registerService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EmailOtpTokenRepository tokenRepository;

    @MockBean
    private EmailService emailService;

    @Test
    @DisplayName("REG-IT-01: 2 request verifyRegistrationOtp song song cùng email & OTP -> chỉ 1 thành công")
    void verifyOtp_concurrentSameEmail_onlyOne() throws Exception {
        String email = "concurrent.member@gmail.com";
        registerService.requestRegistrationOtp(
                new RegisterOtpRequest("Concurrent User", email, "123456", "123456"));

        ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService).sendRegistrationOtp(eq(email), eq("Concurrent User"), otpCaptor.capture(), anyInt());
        String otp = otpCaptor.getValue();

        RegisterVerifyOtpRequest verifyReq = new RegisterVerifyOtpRequest(email, otp);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);

        Future<Boolean> f1 = pool.submit(() -> {
            ready.countDown();
            go.await();
            try {
                registerService.verifyRegistrationOtp(verifyReq);
                return true;
            } catch (Exception e) {
                return false;
            }
        });

        Future<Boolean> f2 = pool.submit(() -> {
            ready.countDown();
            go.await();
            try {
                registerService.verifyRegistrationOtp(verifyReq);
                return true;
            } catch (Exception e) {
                return false;
            }
        });

        ready.await();
        go.countDown();

        boolean ok1 = f1.get();
        boolean ok2 = f2.get();
        pool.shutdown();

        assertThat(ok1 ^ ok2).isTrue();
        var saved = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        assertThat(saved.hasVerifiedEmail()).isTrue();
    }

    @Test
    @DisplayName("REG-IT-02: nhập sai OTP thực sự tăng và lưu attempt_count xuống PostgreSQL (không rollback)")
    void verifyOtp_wrongCode_persistsAttemptCount() {
        String email = "attempt.member@gmail.com";
        registerService.requestRegistrationOtp(
                new RegisterOtpRequest("Attempt User", email, "123456", "123456"));

        assertThatThrownBy(() -> registerService.verifyRegistrationOtp(
                new RegisterVerifyOtpRequest(email, "000000")))
                .isInstanceOf(ResponseStatusException.class);

        EmailOtpToken latest = tokenRepository
                .findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(email, EmailOtpPurpose.REGISTER)
                .orElseThrow();
        assertThat(latest.getAttemptCount()).isEqualTo(1);
        assertThat(userRepository.existsByEmailIgnoreCase(email)).isFalse();
    }
}
