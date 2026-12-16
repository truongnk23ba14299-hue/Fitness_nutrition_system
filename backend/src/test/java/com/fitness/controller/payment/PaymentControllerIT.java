package com.fitness.controller.payment;

import com.fitness.dto.payment.PaymentInfoResponse;
import com.fitness.dto.payment.SePayWebhookRequest;
import com.fitness.model.*;
import com.fitness.repository.*;
import com.fitness.service.payment.SePayPaymentService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.*;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * PAY-30: Integration test sending 2 concurrent SePay webhooks with the same gatewayTransactionId
 * on real PostgreSQL (Testcontainers).
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "app.payment.sepay.webhook-api-key=it-webhook-secret"
)
@Testcontainers
class PaymentControllerIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired private TestRestTemplate restTemplate;
    @Autowired private SePayPaymentService sePayPaymentService;
    @Autowired private UserRepository userRepository;
    @Autowired private PackageRepository packageRepository;
    @Autowired private PackageEnrollmentRepository enrollmentRepository;
    @Autowired private PaymentRepository paymentRepository;
    @Autowired private BankTransactionRepository bankTransactionRepository;

    private User saveClient() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        return userRepository.save(User.builder()
                .fullName("IT Webhook Client " + suffix)
                .email("ctrl-it-" + suffix + "@test.local")
                .role("ROLE_CLIENT")
                .build());
    }

    private WorkoutPackage savePackage() {
        String suffix = UUID.randomUUID().toString().substring(0, 6);
        return packageRepository.save(WorkoutPackage.builder()
                .title("IT Ctrl Pkg " + suffix)
                .price(new BigDecimal("500000"))
                .durationMonths(1)
                .isActive(true)
                .build());
    }

    private PackageEnrollment savePendingEnrollment(User user, WorkoutPackage pkg) {
        return enrollmentRepository.save(PackageEnrollment.builder()
                .user(user)
                .workoutPackage(pkg)
                .totalPrice(new BigDecimal("500000"))
                .startDate(LocalDate.now())
                .endDate(LocalDate.now().plusMonths(1))
                .status(EnrollmentStatus.PENDING_PAYMENT)
                .paymentMethod("VIETQR")
                .build());
    }

    @Test
    @DisplayName("PAY-30: 2 concurrent webhook requests with same transactionId -> both return 200, only 1 bank_transaction saved")
    void webhook_concurrentDuplicate_bothReturn200() throws Exception {
        User owner = saveClient();
        WorkoutPackage pkg = savePackage();
        PackageEnrollment enrollment = savePendingEnrollment(owner, pkg);
        PaymentInfoResponse info = sePayPaymentService.createVietQrPayment(
                owner, "ENROLLMENT", enrollment.getId(), new BigDecimal("500000"), null
        );

        long gwTxId = System.nanoTime();
        SePayWebhookRequest payload = new SePayWebhookRequest();
        payload.setId(gwTxId);
        payload.setTransferType("in");
        payload.setTransferAmount(new BigDecimal("500000"));
        payload.setContent("CK " + info.paymentCode());
        payload.setReferenceCode("FT-DUP-1");
        payload.setTransactionDate("2026-12-04 10:00:00");

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("Authorization", "Apikey it-webhook-secret");
        HttpEntity<SePayWebhookRequest> requestEntity = new HttpEntity<>(payload, headers);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        List<ResponseEntity<Map<String, Boolean>>> responses = new CopyOnWriteArrayList<>();
        List<Throwable> errors = new CopyOnWriteArrayList<>();
        List<Future<?>> futures = new ArrayList<>();

        for (int i = 0; i < 2; i++) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                try {
                    start.await();
                    ResponseEntity<Map<String, Boolean>> resp = restTemplate.exchange(
                            "/api/payments/webhook/sepay",
                            HttpMethod.POST,
                            requestEntity,
                            new ParameterizedTypeReference<>() {}
                    );
                    responses.add(resp);
                } catch (Throwable t) {
                    errors.add(t);
                }
            }));
        }

        assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
        start.countDown();
        for (Future<?> f : futures) {
            f.get(30, TimeUnit.SECONDS);
        }
        pool.shutdown();

        assertThat(errors).isEmpty();
        assertThat(responses).hasSize(2);
        for (ResponseEntity<Map<String, Boolean>> resp : responses) {
            assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(resp.getBody()).containsEntry("success", true);
        }

        String gwTxIdStr = String.valueOf(gwTxId);
        List<BankTransaction> savedTxs = bankTransactionRepository.findAll().stream()
                .filter(tx -> gwTxIdStr.equals(tx.getGatewayTransactionId()))
                .toList();
        assertThat(savedTxs).hasSize(1);
        assertThat(paymentRepository.findByPaymentCode(info.paymentCode()).orElseThrow().getStatus())
                .isEqualTo("PAID");
        assertThat(enrollmentRepository.findById(enrollment.getId()).orElseThrow().getStatus())
                .isEqualTo(EnrollmentStatus.ACTIVE);
    }
}
