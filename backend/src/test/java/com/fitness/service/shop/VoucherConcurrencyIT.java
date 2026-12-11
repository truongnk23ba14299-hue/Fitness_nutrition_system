package com.fitness.service.shop;

import com.fitness.model.Voucher;
import com.fitness.repository.VoucherRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Integration test cho VoucherService trên PostgreSQL thật (Testcontainers).
 * KHÔNG đặt @Transactional ở class: các luồng phải thấy dữ liệu đã commit.
 */
@SpringBootTest
@Testcontainers
class VoucherConcurrencyIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private VoucherService voucherService;

    @Autowired
    private VoucherRepository voucherRepository;

    private Long voucherId;

    @AfterEach
    void cleanup() {
        if (voucherId != null) {
            voucherRepository.deleteById(voucherId);
        }
    }

    @Test
    @DisplayName("VOU-12: quantity=5, 20 luồng cùng apply → đúng 5 thành công, usedCount=5")
    void applyAndConsume_concurrent_neverExceedsQuantity() throws Exception {
        // ---- Arrange: voucher 5 lượt, code ngẫu nhiên để không đụng seed data
        String code = "IT" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Voucher saved = voucherRepository.save(Voucher.builder()
                .code(code)
                .title("VOU-12 concurrency")
                .discountType(Voucher.DiscountType.PERCENT)
                .discountValue(new BigDecimal("10"))
                .minOrderValue(BigDecimal.ZERO)
                .quantity(5)
                .usedCount(0)
                .scope("ALL")
                .isActive(true)
                .startDate(LocalDateTime.now().minusDays(1))
                .expiryDate(LocalDateTime.now().plusDays(1))
                .build());
        voucherId = saved.getId();

        int threads = 20;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads); // chờ tất cả luồng sẵn sàng
        CountDownLatch start = new CountDownLatch(1);       // "phát súng" xuất phát
        AtomicInteger success = new AtomicInteger();
        List<Integer> failStatuses = new CopyOnWriteArrayList<>();
        List<Throwable> unexpected = new CopyOnWriteArrayList<>();

        // ---- Act
        List<Future<?>> futures = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                try {
                    start.await();
                    voucherService.applyAndConsumeVoucher(code, new BigDecimal("1000000"), "PRODUCT");
                    success.incrementAndGet();
                } catch (ResponseStatusException e) {
                    failStatuses.add(e.getStatusCode().value());
                } catch (Throwable t) {
                    unexpected.add(t);
                }
            }));
        }
        assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
        start.countDown(); // thả 20 luồng cùng lúc
        for (Future<?> f : futures) {
            f.get(30, TimeUnit.SECONDS);
        }
        pool.shutdown();

        // ---- Assert
        assertThat(unexpected).as("không được có lỗi lạ (deadlock, SQL...)").isEmpty();
        assertThat(success.get()).isEqualTo(5);
        assertThat(failStatuses)
                .hasSize(15)
                // 409: thua ở câu UPDATE nguyên tử; 400: validate đã thấy hết lượt
                .allMatch(s -> s == 409 || s == 400);
        assertThat(voucherRepository.findById(voucherId).orElseThrow().getUsedCount())
                .isEqualTo(5);
    }
}
