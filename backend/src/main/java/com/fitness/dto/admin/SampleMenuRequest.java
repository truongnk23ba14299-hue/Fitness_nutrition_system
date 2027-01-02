package com.fitness.dto.admin;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.List;

public record SampleMenuRequest(
        @NotBlank(message = "Menu name is required")
        @Size(max = 150, message = "Menu name must be at most 150 characters")
        String title,

        @Size(max = 2000, message = "Description must be at most 2000 characters")
        String description,

        String goal,

        // DRAFT (default) or PUBLISHED
        String status,

        @NotEmpty(message = "A menu needs at least 1 meal")
        @Size(max = 50, message = "A menu can have at most 50 meals")
        @Valid
        List<Item> items
) {
    public record Item(
            @NotNull(message = "Please select a meal")
            Long mealId,

            @NotBlank(message = "Meal slot is required")
            String mealSlot,

            // Number of servings, 1 when omitted
            @DecimalMin(value = "0.01", message = "Servings must be greater than 0")
            @DecimalMax(value = "99", message = "Servings must be at most 99")
            @Digits(integer = 2, fraction = 2, message = "Servings can have at most 2 decimal places")
            BigDecimal servings
    ) {}
}
