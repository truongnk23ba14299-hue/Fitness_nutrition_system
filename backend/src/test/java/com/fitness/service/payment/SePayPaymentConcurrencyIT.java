package com.fitness.service.payment;

import com.fitness.dto.payment.PaymentInfoResponse;
import com.fitness.dto.payment.SePayWebhookRequest;
import com.fitness.model.*;
import com.fitness.repository.*;
import com.fitness.service.shop.VoucherService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Concurrency integration test for SePayPaymentService on real PostgreSQL (Testcontainers).
 * Do NOT annotate the class with @Transactional: threads must observe committed data.
 */
@SpringBootTest(properties = "app.payment.sepay.webhook-api-key=it-webhook-secret")
@Testcontainers
class SePayPaymentConcurrencyIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired private SePayPaymentService sePayPaymentService;
    @Autowired private VoucherService voucherService;
    @Autowired private UserRepository userRepository;
    @Autowired private PackageRepository packageRepository;
    @Autowired private PackageEnrollmentRepository enrollmentRepository;
    @Autowired private PaymentRepository paymentRepository;
    @Autowired private VoucherRepository voucherRepository;
    @Autowired private BankTransactionRepository bankTransactionRepository;

    private User saveClient() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        return userRepository.save(User.builder()
                .fullName("IT Client " + suffix)
                .email("pay-it-" + suffix + "@test.local")
                .role("ROLE_CLIENT")
                .build());
    }

    private WorkoutPackage savePackage() {
        String suffix = UUID.randomUUID().toString().substring(0, 6);
        return packageRepository.save(WorkoutPackage.builder()
                .title("IT Package " + suffix)
                .price(new BigDecimal("500000"))
                .durationMonths(1)
                .isActive(true)
                .build());
    }

    private PackageEnrollment savePendingEnrollment(User user, WorkoutPackage pkg, String voucherCode) {
        return enrollmentRepository.save(PackageEnrollment.builder()
                .user(user)
                .workoutPackage(pkg)
                .totalPrice(new BigDecimal("500000"))
                .startDate(LocalDate.now())
                .endDate(LocalDate.now().plusMonths(1))
                .status(EnrollmentStatus.PENDING_PAYMENT)
                .voucherCode(voucherCode)
                .paymentMethod("VIETQR")
                .build());
    }

    @Test
    @DisplayName("PAY-28: cancelling payment (restoring voucher) + consuming voucher concurrently -> no lost update on usedCount")
    void restoreVoucher_concurrentWithApply_noLostUpdate() throws Exception {
        String code = "PAY" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Voucher voucher = voucherRepository.save(Voucher.builder()
                .code(code)
                .title("PAY-28 concurrency")
                .discountType(Voucher.DiscountType.PERCENT)
                .discountValue(new BigDecimal("10"))
                .minOrderValue(BigDecimal.ZERO)
                .quantity(100)
                .usedCount(10)
                .scope("ALL")
                .isActive(true)
                .startDate(LocalDateTime.now().minusDays(1))
                .expiryDate(LocalDateTime.now().plusDays(1))
                .build());

        User owner = saveClient();
        WorkoutPackage pkg = savePackage();
        int rounds = 10;
        List<Long> enrollmentIds = new ArrayList<>();
        List<String> paymentCodes = new ArrayList<>();
        for (int i = 0; i < rounds; i++) {
            PackageEnrollment enrollment = savePendingEnrollment(owner, pkg, code);
            PaymentInfoResponse info = sePayPaymentService.createVietQrPayment(
                    owner, "ENROLLMENT", enrollment.getId(), new BigDecimal("500000"), null
            );
            enrollmentIds.add(enrollment.getId());
            paymentCodes.add(info.paymentCode());
        }

        List<Callable<Void>> tasks = new ArrayList<>();
        for (String paymentCode : paymentCodes) {
            tasks.add(() -> {
                sePayPaymentService.cancelPayment(paymentCode, owner);
                return null;
            });
            tasks.add(() -> {
                voucherService.applyAndConsumeVoucher(code, new BigDecimal("500000"), "PACKAGE");
                return null;
            });
        }

        ExecutorService pool = Executors.newFixedThreadPool(tasks.size());
        CountDownLatch ready = new CountDownLatch(tasks.size());
        CountDownLatch start = new CountDownLatch(1);
        List<Throwable> errors = new CopyOnWriteArrayList<>();
        List<Future<?>> futures = new ArrayList<>();

        for (Callable<Void> task : tasks) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                try {
                    start.await();
                    task.call();
                } catch (Throwable t) {
                    errors.add(t);
                }
            }));
        }

        assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
        start.countDown();
        for (Future<?> f : futures) {
            f.get(60, TimeUnit.SECONDS);
        }
        pool.shutdown();

        assertThat(errors).isEmpty();
        for (String paymentCode : paymentCodes) {
            assertThat(paymentRepository.findByPaymentCode(paymentCode).orElseThrow().getStatus())
                    .isEqualTo("CANCELLED");
        }
        for (Long enrollmentId : enrollmentIds) {
            assertThat(enrollmentRepository.findById(enrollmentId).orElseThrow().getStatus())
                    .isEqualTo(EnrollmentStatus.CANCELLED);
        }
        assertThat(voucherRepository.findById(voucher.getId()).orElseThrow().getUsedCount())
                .isEqualTo(10);
    }

    @Test
    @DisplayName("PAY-29: webhook and expire scheduler running concurrently on same payment -> only one wins, state remains consistent")
    void webhookAndExpire_concurrent_onlyOneWins() throws Exception {
        User owner = saveClient();
        WorkoutPackage pkg = savePackage();

        for (int round = 0; round < 5; round++) {
            PackageEnrollment enrollment = savePendingEnrollment(owner, pkg, null);
            PaymentInfoResponse info = sePayPaymentService.createVietQrPayment(
                    owner, "ENROLLMENT", enrollment.getId(), new BigDecimal("500000"), null
            );
            Payment payment = paymentRepository.findByPaymentCode(info.paymentCode()).orElseThrow();
            payment.setExpiresAt(LocalDateTime.now().minusMinutes(5));
            Payment overduePayment = paymentRepository.save(payment);

            long gwTxId = System.nanoTime() + round;
            SePayWebhookRequest req = new SePayWebhookRequest();
            req.setId(gwTxId);
            req.setTransferType("in");
            req.setTransferAmount(new BigDecimal("500000"));
            req.setContent("CK " + info.paymentCode());
            req.setReferenceCode("FT-CONC-" + round);
            req.setTransactionDate("2026-12-04 10:00:00");

            ExecutorService pool = Executors.newFixedThreadPool(2);
            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch start = new CountDownLatch(1);
            List<Throwable> errors = new CopyOnWriteArrayList<>();

            Future<?> webhookFuture = pool.submit(() -> {
                ready.countDown();
                try {
                    start.await();
                    sePayPaymentService.handleSePayWebhook("Apikey it-webhook-secret", req);
                } catch (Throwable t) {
                    errors.add(t);
                }
            });
            Future<?> expireFuture = pool.submit(() -> {
                ready.countDown();
                try {
                    start.await();
                    sePayPaymentService.expireSinglePayment(overduePayment);
                } catch (Throwable t) {
                    errors.add(t);
                }
            });

            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            webhookFuture.get(30, TimeUnit.SECONDS);
            expireFuture.get(30, TimeUnit.SECONDS);
            pool.shutdown();

            assertThat(errors).isEmpty();

            Payment finalPayment = paymentRepository.findByPaymentCode(info.paymentCode()).orElseThrow();
            PackageEnrollment finalEnrollment = enrollmentRepository.findById(enrollment.getId()).orElseThrow();
            BankTransaction bankTx = bankTransactionRepository.findByGatewayTransactionId(String.valueOf(gwTxId))
                    .orElseThrow();

            if ("PAID".equals(finalPayment.getStatus())) {
                assertThat(finalEnrollment.getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);
                assertThat(bankTx.getStatus()).isEqualTo(BankTransaction.MATCHED);
            } else {
                assertThat(finalPayment.getStatus()).isEqualTo("EXPIRED");
                assertThat(finalEnrollment.getStatus()).isEqualTo(EnrollmentStatus.CANCELLED);
                assertThat(bankTx.getStatus()).isEqualTo(BankTransaction.LATE);
            }
        }
    }
}
