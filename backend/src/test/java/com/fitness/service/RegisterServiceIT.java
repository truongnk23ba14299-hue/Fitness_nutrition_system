package com.fitness.service;

import com.fitness.dto.PhoneRegisterRequest;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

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

    @Test
    @DisplayName("REG-05: 2 request đăng ký cùng SĐT song song -> chỉ 1 thành công")
    void registerWithPhone_concurrentSamePhone_onlyOne() throws Exception {
        String phone = "0987654321";
        PhoneRegisterRequest req1 = new PhoneRegisterRequest("User 1", phone, null, "123456", "123456");
        PhoneRegisterRequest req2 = new PhoneRegisterRequest("User 2", phone, null, "123456", "123456");

        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch go = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);

        Future<Boolean> f1 = pool.submit(() -> {
            ready.countDown();
            go.await();
            try {
                registerService.registerWithPhone(req1);
                return true;
            } catch (Exception e) {
                return false;
            }
        });

        Future<Boolean> f2 = pool.submit(() -> {
            ready.countDown();
            go.await();
            try {
                registerService.registerWithPhone(req2);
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

        assertThat(ok1 ^ ok2).isTrue(); // Đúng 1 luồng thành công, 1 luồng thất bại
        assertThat(userRepository.existsByPhone(phone)).isTrue();
    }
}