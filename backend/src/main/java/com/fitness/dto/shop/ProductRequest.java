package com.fitness.dto.shop;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record ProductRequest(

        @NotBlank(message = "Product name is required")
        @Size(max = 150, message = "Product name must be at most 150 characters")
        String name,

        @Size(max = 2000, message = "Description must be at most 2000 characters")
        String description,

        @NotBlank(message = "Category is required")
        @Size(max = 100, message = "Category must be at most 100 characters")
        String category,

        @Size(max = 100, message = "Brand must be at most 100 characters")
        String brand,

        @NotNull(message = "Product price is required")
        @Positive(message = "Product price must be greater than 0")
        @Digits(integer = 10, fraction = 2, message = "Price format is invalid")
        BigDecimal price,

        @NotNull(message = "Stock quantity is required")
        @PositiveOrZero(message = "Stock quantity must be >= 0")
        Integer stockQuantity,

        @Size(max = 500, message = "Image URL must be at most 500 characters")
        String imageUrl,

        @Positive(message = "Weight must be > 0")
        @Digits(integer = 6, fraction = 3, message = "Weight format is invalid")
        BigDecimal weightKg

) {}