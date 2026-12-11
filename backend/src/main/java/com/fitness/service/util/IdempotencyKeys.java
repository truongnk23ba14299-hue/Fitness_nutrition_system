package com.fitness.service.util;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.regex.Pattern;

/**
 * Chuẩn hóa header Idempotency-Key (frontend sinh 1 lần cho mỗi lượt thanh toán).
 * Không gửi header -> null (giữ hành vi cũ, không chống trùng).
 */
public final class IdempotencyKeys {

    public static final String HEADER = "Idempotency-Key";
    private static final Pattern VALID = Pattern.compile("^[A-Za-z0-9_-]{8,64}$");

    private IdempotencyKeys() {}

    public static String normalize(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String key = raw.trim();
        if (!VALID.matcher(key).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Idempotency-Key không hợp lệ (8-64 ký tự chữ, số, '-' hoặc '_')");
        }
        return key;
    }
}
