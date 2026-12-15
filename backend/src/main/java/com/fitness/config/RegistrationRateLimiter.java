package com.fitness.config;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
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
 * Chống tạo tài khoản rác & spam OTP hàng loạt: giới hạn số lần gọi theo scope + IP.
 * Cửa sổ trượt 1 giờ lưu trong RAM (backend chạy 1 máy nên không cần Redis).
 */
@Component
public class RegistrationRateLimiter {

    private static final Duration WINDOW = Duration.ofHours(1);

    private final int maxPerWindow;
    private final int verifyMaxPerWindow;
    private final Map<String, Deque<Instant>> attemptsByIp = new ConcurrentHashMap<>();

    public RegistrationRateLimiter(int maxPerWindow) {
        this(maxPerWindow, 20);
    }

    @Autowired
    public RegistrationRateLimiter(
            @Value("${app.security.register-limit-per-hour:5}") int maxPerWindow,
            @Value("${app.security.otp-verify-limit-per-hour:20}") int verifyMaxPerWindow
    ) {
        this.maxPerWindow = maxPerWindow;
        this.verifyMaxPerWindow = verifyMaxPerWindow;
    }

    public void checkAndRecord(HttpServletRequest request) {
        checkAndRecord("register", request, maxPerWindow);
    }

    /**
     * Giới hạn cho bước gửi OTP (register-otp, forgot-otp): mặc định 5 lần/giờ/IP.
     */
    public void checkAndRecord(String scope, HttpServletRequest request) {
        checkAndRecord(scope, request, maxPerWindow);
    }

    /**
     * Giới hạn rộng hơn cho bước xác minh OTP (register-verify, forgot-reset): mặc định 20 lần/giờ/IP
     * để người dùng lỡ nhập sai 5 lần ở mã đầu vẫn có thể bấm gửi lại mã mới và nhập tiếp.
     */
    public void checkAndRecordOtpVerify(String scope, HttpServletRequest request) {
        checkAndRecord(scope, request, verifyMaxPerWindow);
    }

    private void checkAndRecord(String scope, HttpServletRequest request, int limit) {
        String ip = request.getRemoteAddr() == null ? "unknown" : request.getRemoteAddr();
        String key = (scope == null || scope.isBlank() ? "default" : scope) + ":" + ip;
        Instant now = Instant.now();
        Deque<Instant> attempts = attemptsByIp.computeIfAbsent(key, k -> new ArrayDeque<>());

        synchronized (attempts) {
            Instant cutoff = now.minus(WINDOW);
            while (!attempts.isEmpty() && attempts.peekFirst().isBefore(cutoff)) {
                attempts.pollFirst();
            }
            if (attempts.size() >= limit) {
                long minutes = Math.max(1, Duration.between(now, attempts.peekFirst().plus(WINDOW)).toMinutes() + 1);
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "Too many failed sign-in attempts. Please try again in " + minutes + " minute(s).");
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
