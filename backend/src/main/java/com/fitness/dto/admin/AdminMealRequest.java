package com.fitness.dto.admin;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record AdminMealRequest(
        @NotBlank(message = "Meal name is required")
        @Size(max = 150, message = "Meal name must be at most 150 characters")
        String name,

        @NotBlank(message = "Category is required")
        String category,

        @NotNull(message = "Calories are required")
        @Min(value = 0, message = "Calories must not be negative")
        @Max(value = 10000, message = "Calories must be at most 10000")
        Integer calories,

        @DecimalMin(value = "0", message = "Protein must not be negative")
        @DecimalMax(value = "999.9", message = "Protein must be at most 999.9 g")
        BigDecimal proteinG,

        @DecimalMin(value = "0", message = "Carbs must not be negative")
        @DecimalMax(value = "999.9", message = "Carbs must be at most 999.9 g")
        BigDecimal carbsG,

        @DecimalMin(value = "0", message = "Fat must not be negative")
        @DecimalMax(value = "999.9", message = "Fat must be at most 999.9 g")
        BigDecimal fatG,

        @Size(max = 60, message = "Serving must be at most 60 characters")
        String serving,

        String imageUrl,

        @Size(max = 2000, message = "Description must be at most 2000 characters")
        String description
) {}
