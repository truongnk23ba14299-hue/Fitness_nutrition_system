package com.fitness.dto.shop;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

/**
 * DTO receiving voucher validation input from Frontend
 */
public record ValidateVoucherRequest(
        @NotBlank(message = "Voucher code is required")
        String code,

        @NotNull(message = "Order subtotal is required")
        @PositiveOrZero(message = "Order subtotal must be >= 0")
        BigDecimal subtotal,

        String scope // PACKAGE, PRODUCT, ALL
) {
}
