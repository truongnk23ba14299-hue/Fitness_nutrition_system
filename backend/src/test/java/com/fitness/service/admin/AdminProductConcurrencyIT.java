package com.fitness.service.admin;

import com.fitness.dto.shop.OrderItemRequest;
import com.fitness.dto.shop.OrderRequest;
import com.fitness.model.Product;
import com.fitness.model.User;
import com.fitness.repository.ProductRepository;
import com.fitness.repository.UserRepository;
import com.fitness.service.shop.OrderService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * APR-05 🐞: admin nhập kho chạy song song với khách đặt hàng trên CÙNG một sản phẩm.
 * Tồn kho cuối phải = đầu + nhập − mua (không mất cập nhật).
 *
 * Chạy trên PostgreSQL thật. KHÔNG đặt @Transactional ở class.
 * Container bị hủy sau test nên không cần dọn dữ liệu.
 */
@SpringBootTest
@Testcontainers
class AdminProductConcurrencyIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired private AdminProductService adminProductService;
    @Autowired private OrderService orderService;
    @Autowired private ProductRepository productRepository;
    @Autowired private UserRepository userRepository;

    private User saveClient() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        return userRepository.save(User.builder()
                .fullName("Client " + suffix)
                .email("it-" + suffix + "@test.local")
                .role("CLIENT")
                .phoneVerified(true) // đặt COD được, không cần QR
                .build());
    }

    private Product saveProduct(int stock) {
        Product p = new Product();
        p.setName("APR-05 " + UUID.randomUUID().toString().substring(0, 6));
        p.setCategory("SUPPLEMENT");
        p.setPrice(new BigDecimal("100000"));
        p.setStockQuantity(stock);
        p.setProductStatus(stock > 0 ? Product.ProductStatus.ACTIVE : Product.ProductStatus.OUT_OF_STOCK);
        return productRepository.save(p);
    }

    private int stockOf(Long productId) {
        return productRepository.findById(productId).orElseThrow().getStockQuantity();
    }

    /** Chạy tất cả task cùng lúc (2 latch), trả về danh sách lỗi. */
    private List<Throwable> runConcurrently(List<Callable<Void>> tasks) throws Exception {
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
        for (Future<?> f : futures) f.get(60, TimeUnit.SECONDS);
        pool.shutdown();
        return errors;
    }

    @Test
    @DisplayName("APR-05: 10 lần nhập kho (+5) + 10 đơn mua (−1) song song → stock = 100 + 50 − 10")
    void addStock_concurrentWithOrder_noLostUpdate() throws Exception {
        final int rounds = 10;
        Product product = saveProduct(100);
        List<User> buyers = new ArrayList<>();
        for (int i = 0; i < rounds; i++) buyers.add(saveClient());

        List<Callable<Void>> tasks = new ArrayList<>();
        for (int i = 0; i < rounds; i++) {
            User buyer = buyers.get(i);
            tasks.add(() -> { adminProductService.addStock(product.getId(), 5); return null; });
            tasks.add(() -> {
                orderService.createOrder(new OrderRequest(
                        List.of(new OrderItemRequest(product.getId(), 1)),
                        "Khách IT", "0912345678", "Hà Nội", null, "COD", null), buyer);
                return null;
            });
        }

        List<Throwable> errors = runConcurrently(tasks);

        assertThat(errors).as("mọi lệnh nhập kho và đặt hàng đều phải thành công").isEmpty();
        assertThat(stockOf(product.getId())).as("tồn kho cuối (mất cập nhật nếu ≠ 140)").isEqualTo(140);
    }

    @Test
    @DisplayName("APR-05b: 10 lần nhập kho (+3) song song từ OUT_OF_STOCK → stock = 30, ACTIVE")
    void addStock_concurrentAdds_allCounted() throws Exception {
        Product product = saveProduct(0);

        List<Callable<Void>> tasks = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            tasks.add(() -> { adminProductService.addStock(product.getId(), 3); return null; });
        }

        List<Throwable> errors = runConcurrently(tasks);

        assertThat(errors).isEmpty();
        Product after = productRepository.findById(product.getId()).orElseThrow();
        assertThat(after.getStockQuantity()).isEqualTo(30);
        assertThat(after.getProductStatus()).isEqualTo(Product.ProductStatus.ACTIVE);
    }
}
