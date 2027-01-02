package com.fitness.dto.admin;

import jakarta.validation.constraints.NotNull;

public record UpdateMealStatusRequest(
        @NotNull(message = "isActive is required")
        Boolean isActive
) {}
