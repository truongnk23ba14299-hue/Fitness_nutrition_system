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
 * Chống brute-force mật khẩu trên endpoint đăng nhập:
 * khóa tạm theo IP sau khi đăng nhập sai quá ngưỡng (mặc định 10 lần / 15 phút).
 */
@Component
public class LoginRateLimiter {

    private final int maxFailures;
    private final Duration window;
    private final Map<String, Deque<Instant>> failuresByIp = new ConcurrentHashMap<>();

    @Autowired
    public LoginRateLimiter(
            @Value("${app.security.login-max-failures:10}") int maxFailures,
            @Value("${app.security.login-window-minutes:15}") int windowMinutes
    ) {
        this.maxFailures = maxFailures;
        this.window = Duration.ofMinutes(Math.max(1, windowMinutes));
    }

    public void checkAllowed(HttpServletRequest request) {
        String ip = extractIp(request);
        Deque<Instant> failures = failuresByIp.get(ip);
        if (failures == null) {
            return;
        }
        Instant now = Instant.now();
        synchronized (failures) {
            evictExpired(failures, now);
            if (failures.size() >= maxFailures) {
                long minutes = Math.max(1, Duration.between(now, failures.peekFirst().plus(window)).toMinutes() + 1);
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Too many failed sign-in attempts. Please try again in " + minutes + " minute(s)."
                );
            }
        }
    }

    public void recordFailure(HttpServletRequest request) {
        String ip = extractIp(request);
        Instant now = Instant.now();
        Deque<Instant> failures = failuresByIp.computeIfAbsent(ip, k -> new ArrayDeque<>());
        synchronized (failures) {
            evictExpired(failures, now);
            failures.addLast(now);
        }
    }

    public void clearFailures(HttpServletRequest request) {
        failuresByIp.remove(extractIp(request));
    }

    @Scheduled(fixedDelay = 10 * 60_000)
    public void cleanup() {
        Instant cutoff = Instant.now().minus(window);
        failuresByIp.entrySet().removeIf(entry -> {
            synchronized (entry.getValue()) {
                entry.getValue().removeIf(t -> t.isBefore(cutoff));
                return entry.getValue().isEmpty();
            }
        });
    }

    private void evictExpired(Deque<Instant> failures, Instant now) {
        Instant cutoff = now.minus(window);
        while (!failures.isEmpty() && failures.peekFirst().isBefore(cutoff)) {
            failures.pollFirst();
        }
    }

    private String extractIp(HttpServletRequest request) {
        if (request == null || request.getRemoteAddr() == null || request.getRemoteAddr().isBlank()) {
            return "unknown";
        }
        return request.getRemoteAddr();
    }
}
