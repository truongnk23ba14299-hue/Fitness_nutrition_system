package com.fitness.dto.admin;

import jakarta.validation.constraints.NotNull;

public record UpdateTrainerStatusRequest(
        @NotNull(message = "Active status (isActive) cannot be null")
        Boolean isActive
) {}