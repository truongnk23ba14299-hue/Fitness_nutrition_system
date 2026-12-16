package com.fitness.dto.admin;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record UserManagementResponse(
        Long id,
        String fullName,
        String email,
        String role,
        String status,
        String phone,
        LocalDateTime createdAt,
        Double heightCm,
        Double weightKg,
        String avatarUrl,
        String username,
        String address,
        String gender,
        LocalDate dateOfBirth,
        String medicalNote,
        Boolean phoneVerified,
        String authProvider,
        Boolean mustChangePassword
) {
    public UserManagementResponse(
            Long id,
            String fullName,
            String email,
            String role,
            String status,
            String phone,
            LocalDateTime createdAt,
            Double heightCm,
            Double weightKg,
            String avatarUrl
    ) {
        this(
                id, fullName, email, role, status, phone, createdAt, heightCm, weightKg, avatarUrl,
                null, null, null, null, null, null, null, null
        );
    }
}