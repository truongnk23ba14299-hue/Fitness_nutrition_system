package com.fitness.service.admin;

import com.fitness.dto.shop.OrderItemRequest;
import com.fitness.dto.shop.OrderRequest;
import com.fitness.model.Order;
import com.fitness.model.Product;
import com.fitness.model.User;
import com.fitness.repository.OrderRepository;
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
 * AOR-04: admin order cancellation (restocking) running concurrently with new customer orders (deducting stock)
 * on the SAME product. Final stock must equal initial + restored - purchased (no lost updates).
 *
 * Runs on real PostgreSQL. Do NOT annotate the class with @Transactional.
 * Container is destroyed after the test so no cleanup is needed.
 */
@SpringBootTest
@Testcontainers
class AdminOrderConcurrencyIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired private OrderService orderService;
    @Autowired private AdminOrderService adminOrderService;
    @Autowired private ProductRepository productRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private OrderRepository orderRepository;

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
        p.setName("AOR-04 " + UUID.randomUUID().toString().substring(0, 6));
        p.setCategory("SUPPLEMENT");
        p.setPrice(new BigDecimal("100000"));
        p.setStockQuantity(stock);
        p.setProductStatus(Product.ProductStatus.ACTIVE);
        return productRepository.save(p);
    }

    private OrderRequest orderOf(Long productId, int qty) {
        return new OrderRequest(List.of(new OrderItemRequest(productId, qty)),
                "IT Guest", "0912345678", "Hanoi", null, "COD", null);
    }

    private int stockOf(Long productId) {
        return productRepository.findById(productId).orElseThrow().getStockQuantity();
    }

    @Test
    @DisplayName("AOR-04: 10 cancellations + 10 new orders concurrently -> final stock is consistent")
    void cancelOrder_concurrentWithNewOrder_stockConsistent() throws Exception {
        // ---- Arrange: stock 100, pre-create 10 PENDING orders of 1 item each -> stock 90
        final int rounds = 10;
        Product product = saveProduct(100);
        User owner = saveClient();
        List<Long> pendingOrderIds = new ArrayList<>();
        for (int i = 0; i < rounds; i++) {
            pendingOrderIds.add(orderService.createOrder(orderOf(product.getId(), 1), owner).orderId());
        }
        assertThat(stockOf(product.getId())).isEqualTo(90);

        List<User> buyers = new ArrayList<>();
        for (int i = 0; i < rounds; i++) buyers.add(saveClient());

        // ---- Act: 10 cancellations (+1 each) and 10 new orders (-1 each) start simultaneously
        List<Callable<Void>> tasks = new ArrayList<>();
        for (int i = 0; i < rounds; i++) {
            Long orderId = pendingOrderIds.get(i);
            User buyer = buyers.get(i);
            tasks.add(() -> { adminOrderService.updateOrderStatus(orderId, Order.OrderStatus.CANCELLED); return null; });
            tasks.add(() -> { orderService.createOrder(orderOf(product.getId(), 1), buyer); return null; });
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
        for (Future<?> f : futures) f.get(60, TimeUnit.SECONDS);
        pool.shutdown();

        // ---- Assert
        assertThat(errors).as("all cancellations and new orders must succeed").isEmpty();
        for (Long id : pendingOrderIds) {
            assertThat(orderRepository.findById(id).orElseThrow().getOrderStatus())
                    .isEqualTo(Order.OrderStatus.CANCELLED);
        }
        // 90 + 10 (restored) - 10 (purchased) = 90
        assertThat(stockOf(product.getId())).as("final stock (lost update if != 90)").isEqualTo(90);
    }

    @Test
    @DisplayName("AOR-04b: 2 admins cancel the same order concurrently -> stock restored only once")
    void cancelOrder_sameOrderTwiceConcurrently_restoresStockOnce() throws Exception {
        Product product = saveProduct(10);
        Long orderId = orderService.createOrder(orderOf(product.getId(), 3), saveClient()).orderId();
        assertThat(stockOf(product.getId())).isEqualTo(7);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        List<Throwable> errors = new CopyOnWriteArrayList<>();
        List<Future<?>> futures = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            futures.add(pool.submit(() -> {
                try {
                    start.await();
                    adminOrderService.updateOrderStatus(orderId, Order.OrderStatus.CANCELLED);
                } catch (Throwable t) {
                    errors.add(t);
                }
            }));
        }
        start.countDown();
        for (Future<?> f : futures) f.get(30, TimeUnit.SECONDS);
        pool.shutdown();

        // Second call must be rejected because the order is already CANCELLED
        assertThat(errors).hasSize(1);
        assertThat(errors.get(0)).isInstanceOf(IllegalArgumentException.class);
        assertThat(stockOf(product.getId())).as("stock restored only once").isEqualTo(10);
    }
}
