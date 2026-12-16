package com.fitness.service.shop;

import com.fitness.dto.shop.OrderItemRequest;
import com.fitness.dto.shop.OrderRequest;
import com.fitness.model.Product;
import com.fitness.model.User;
import com.fitness.repository.OrderRepository;
import com.fitness.repository.ProductRepository;
import com.fitness.repository.UserRepository;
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
 * ORD-10: 2 users order the last item concurrently.
 * OrderService locks product rows with findAllByIdForUpdate (SELECT ... FOR UPDATE),
 * so only 1 order succeeds. Must run on real PostgreSQL.
 * Do NOT annotate the class with @Transactional: threads must observe committed data.
 * Container is destroyed after the test so no cleanup is needed.
 */
@SpringBootTest
@Testcontainers
class OrderConcurrencyIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired private OrderService orderService;
    @Autowired private ProductRepository productRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private OrderRepository orderRepository;

    private User saveClient(String name) {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        return userRepository.save(User.builder()
                .fullName(name)
                .email("it-" + suffix + "@test.local")
                .role("CLIENT")
                .phoneVerified(true) // allows COD without generating QR
                .build());
    }

    private Product saveProduct(int stock) {
        Product p = new Product();
        p.setName("ORD-10 last item " + UUID.randomUUID().toString().substring(0, 6));
        p.setCategory("SUPPLEMENT");
        p.setPrice(new BigDecimal("200000"));
        p.setStockQuantity(stock);
        p.setProductStatus(Product.ProductStatus.ACTIVE);
        return productRepository.save(p);
    }

    @Test
    @DisplayName("ORD-10: stock=1, 2 concurrent buyers -> 1 succeeds, 1 gets 409, stock=0")
    void createOrder_concurrentLastItem_onlyOneSucceeds() throws Exception {
        Product product = saveProduct(1);
        List<User> buyers = List.of(saveClient("Buyer A"), saveClient("Buyer B"));
        long ordersBefore = orderRepository.count();

        ExecutorService pool = Executors.newFixedThreadPool(buyers.size());
        CountDownLatch ready = new CountDownLatch(buyers.size());
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger success = new AtomicInteger();
        List<Integer> failStatuses = new CopyOnWriteArrayList<>();
        List<Throwable> unexpected = new CopyOnWriteArrayList<>();

        List<Future<?>> futures = new ArrayList<>();
        for (User buyer : buyers) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                try {
                    start.await();
                    orderService.createOrder(new OrderRequest(
                            List.of(new OrderItemRequest(product.getId(), 1)),
                            buyer.getFullName(), "0912345678", "Hanoi", null, "COD", null), buyer);
                    success.incrementAndGet();
                } catch (ResponseStatusException e) {
                    failStatuses.add(e.getStatusCode().value());
                } catch (Throwable t) {
                    unexpected.add(t);
                }
            }));
        }
        assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
        start.countDown();
        for (Future<?> f : futures) {
            f.get(30, TimeUnit.SECONDS);
        }
        pool.shutdown();

        assertThat(unexpected).as("no unexpected errors (deadlock, SQL...)").isEmpty();
        assertThat(success.get()).isEqualTo(1);
        assertThat(failStatuses).containsExactly(409);

        Product after = productRepository.findById(product.getId()).orElseThrow();
        assertThat(after.getStockQuantity()).isZero();
        assertThat(after.getProductStatus()).isEqualTo(Product.ProductStatus.OUT_OF_STOCK);
        assertThat(orderRepository.count()).isEqualTo(ordersBefore + 1);
    }
}
