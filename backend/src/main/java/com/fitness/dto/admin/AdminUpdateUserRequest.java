package com.fitness.dto.admin;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;

public record AdminUpdateUserRequest(
        @NotBlank(message = "Họ tên không được để trống")
        String fullName,
        String username,
        @Email(message = "Email không đúng định dạng")
        String email,
        String phone,
        @NotBlank(message = "Vai trò không được để trống")
        String role,
        @NotBlank(message = "Trạng thái không được để trống")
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