package com.fitness.service.util;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.regex.Pattern;

/**
 * Normalizes the Idempotency-Key header (generated once by frontend per checkout attempt).
 * Returns null if header is absent (keeps legacy non-idempotent behavior).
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
                    "Invalid Idempotency-Key (8-64 alphanumeric, '-', or '_' characters)");
        }
        return key;
    }
}
