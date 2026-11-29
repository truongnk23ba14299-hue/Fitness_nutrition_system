package com.fitness.config;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Chống tạo tài khoản rác hàng loạt: giới hạn số lần đăng ký theo IP (mặc định 5 lần/giờ).
 * Cửa sổ trượt lưu trong RAM (backend chạy 1 máy nên không cần Redis).
 */
@Component
public class RegistrationRateLimiter {

    private static final Duration WINDOW = Duration.ofHours(1);

    private final int maxPerWindow;
    private final Map<String, Deque<Instant>> attemptsByIp = new ConcurrentHashMap<>();

    public RegistrationRateLimiter(@Value("${app.security.register-limit-per-hour:5}") int maxPerWindow) {
        this.maxPerWindow = maxPerWindow;
    }

    /**
     * Ghi nhận 1 lần đăng ký từ IP của request; vượt ngưỡng -> 429 Too Many Requests.
     * IP lấy từ getRemoteAddr() (không tin header X-Forwarded-For vì dự án không chạy sau proxy).
     */
    public void checkAndRecord(HttpServletRequest request) {
        String ip = request.getRemoteAddr() == null ? "unknown" : request.getRemoteAddr();
        Instant now = Instant.now();
        Deque<Instant> attempts = attemptsByIp.computeIfAbsent(ip, k -> new ArrayDeque<>());

        synchronized (attempts) {
            Instant cutoff = now.minus(WINDOW);
            while (!attempts.isEmpty() && attempts.peekFirst().isBefore(cutoff)) {
                attempts.pollFirst();
            }
            if (attempts.size() >= maxPerWindow) {
                long minutes = Math.max(1, Duration.between(now, attempts.peekFirst().plus(WINDOW)).toMinutes() + 1);
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "Bạn đã đăng ký quá nhiều lần. Vui lòng thử lại sau " + minutes + " phút.");
            }
            attempts.addLast(now);
        }
    }

    // Dọn các IP không còn lượt nào trong cửa sổ để bộ nhớ không phình ra
    @Scheduled(fixedDelay = 10 * 60_000)
    public void cleanup() {
        Instant cutoff = Instant.now().minus(WINDOW);
        attemptsByIp.entrySet().removeIf(e -> {
            synchronized (e.getValue()) {
                e.getValue().removeIf(t -> t.isBefore(cutoff));
                return e.getValue().isEmpty();
            }
        });
    }
}
