package com.fitness.dto.workout;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;


public record BodyRecordRequest(
        @NotNull(message = "Measurement date is required")
        LocalDate recordDate,

        @NotNull(message = "Weight is required")
        @DecimalMin(value = "1.0", message = "Weight must be greater than 1 kg")
        @DecimalMax(value = "500.0", message = "Invalid weight")
        BigDecimal weightKg,

        @DecimalMin(value = "50.0", message = "Height must be greater than 50 cm")
        @DecimalMax(value = "300.0", message = "Invalid height")
        BigDecimal heightCm,

        @DecimalMin(value = "0.0", message = "Body fat percentage cannot be negative")
        @DecimalMax(value = "100.0", message = "Invalid body fat percentage")
        BigDecimal bodyFatPct,

        @DecimalMin(value = "0.0", message = "Muscle mass cannot be negative")
        @DecimalMax(value = "300.0", message = "Invalid muscle mass")
        BigDecimal muscleKg,

        @Size(max = 255, message = "Note must be at most 255 characters")
        String note
) {}
