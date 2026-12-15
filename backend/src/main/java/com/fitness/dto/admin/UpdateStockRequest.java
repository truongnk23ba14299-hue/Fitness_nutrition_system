package com.fitness.dto.admin;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record UpdateStockRequest(
        @NotNull(message = "Additional stock quantity cannot be null")
        @Positive(message = "Additional stock quantity must be greater than 0")
        Integer additionalStock
){
}