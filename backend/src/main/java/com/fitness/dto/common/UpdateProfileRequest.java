package com.fitness.dto.common;

import jakarta.validation.constraints.NotBlank;

public record UpdateProfileRequest(
        @NotBlank(message = "Full name must not be blank")
        String fullName,
        String phone,
        String address,
        Double heightCm,
        Double weightKg,
        String avatarUrl
) {}