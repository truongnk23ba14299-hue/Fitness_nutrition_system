package com.fitness.dto.shop;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record ProductRequest(

        @NotBlank(message = "Tên sản phẩm không được để trống")
        @Size(max = 150, message = "Tên sản phẩm tối đa 150 ký tự")
        String name,

        @Size(max = 2000, message = "Mô tả tối đa 2000 ký tự")
        String description,

        @NotBlank(message = "Danh mục không được để trống")
        @Size(max = 100, message = "Danh mục tối đa 100 ký tự")
        String category,

        @Size(max = 100, message = "Thương hiệu tối đa 100 ký tự")
        String brand,

        @NotNull(message = "Giá sản phẩm không được để trống")
        @Positive(message = "Giá sản phẩm phải lớn hơn 0")
        @Digits(integer = 10, fraction = 2, message = "Định dạng giá không hợp lệ")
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