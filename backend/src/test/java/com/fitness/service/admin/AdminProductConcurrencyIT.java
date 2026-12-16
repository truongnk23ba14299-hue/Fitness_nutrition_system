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
 * APR-05: admin restocking running concurrently with customer orders on the SAME product.
 * Final stock must equal initial + restocked - purchased (no lost updates).
 *
 * Runs on real PostgreSQL. Do NOT annotate the class with @Transactional.
 * Container is destroyed after the test so no cleanup is needed.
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
                .phoneVerified(true) // allows COD without QR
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

    /** Runs all tasks simultaneously (2 latches) and returns any thrown errors. */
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
    @DisplayName("APR-05: 10 restocks (+5) + 10 orders (-1) concurrently -> stock = 100 + 50 - 10")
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
                        "IT Guest", "0912345678", "Hanoi", null, "COD", null), buyer);
                return null;
            });
        }

        List<Throwable> errors = runConcurrently(tasks);

        assertThat(errors).as("all restocks and orders must succeed").isEmpty();
        assertThat(stockOf(product.getId())).as("final stock (lost update if != 140)").isEqualTo(140);
    }

    @Test
    @DisplayName("APR-05b: 10 concurrent restocks (+3) from OUT_OF_STOCK -> stock = 30, ACTIVE")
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
