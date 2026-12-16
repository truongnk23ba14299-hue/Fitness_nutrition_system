package com.fitness.dto.common;

import java.time.LocalDateTime;

public record UserProfileResponse(
        Long id,
        String fullName,
        String email,
        String role,
        String phone,
        String address,
        Double heightCm,
        Double weightKg,
        String avatarUrl,
        LocalDateTime createdAt,
        boolean hasActivePackage,
        boolean phoneVerified, // Lễ tân đã xác thực SĐT tại quầy
        boolean emailVerified,
        String authProvider,
        boolean hasPassword,
        boolean mustChangePassword
) {}