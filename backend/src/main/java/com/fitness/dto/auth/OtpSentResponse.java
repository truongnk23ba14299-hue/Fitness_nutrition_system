package com.fitness.dto.auth;

public record OtpSentResponse(
        String message,
        String email,
        int expiresInSeconds,
        int resendCooldownSeconds
) {}
