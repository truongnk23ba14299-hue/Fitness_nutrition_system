package com.fitness.dto.admin;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;

public record AdminUpdateUserRequest(
        @NotBlank(message = "Full name must not be blank")
        String fullName,
        String username,
        @Email(message = "Invalid email format")
        String email,
        String phone,
        @NotBlank(message = "Role must not be blank")
        String role,
        @NotBlank(message = "Status must not be blank")
        String status,
        Boolean phoneVerified,
        String address,
        String gender,
        LocalDate dateOfBirth,
        Double heightCm,
        Double weightKg,
        String avatarUrl,
        String medicalNote,
        String newPassword,
        Boolean mustChangePassword
) {}