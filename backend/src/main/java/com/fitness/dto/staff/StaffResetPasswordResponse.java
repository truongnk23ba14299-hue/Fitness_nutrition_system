package com.fitness.dto.staff;

public record StaffResetPasswordResponse(
        Long memberId,
        String memberCode,
        String fullName,
        String loginIdentifier,
        String temporaryPassword,
        String message
) {}
