package com.fitness.dto;

public record OtpSentResponse(
        String message,
        String email,
        int expiresInSeconds,
        int resendCooldownSeconds
) {}
