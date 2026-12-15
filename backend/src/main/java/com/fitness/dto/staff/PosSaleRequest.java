package com.fitness.dto.staff;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;

@JsonIgnoreProperties(ignoreUnknown = true)
public record PosSaleRequest(
        // ID of the workout package or day pass to sell (e.g., 1 = Daily Pass, 2 = 1 Month, 3 = 6 Months, 4 = 12 Months)
        @NotNull(message = "Workout package ID cannot be null")
        @Positive(message = "Workout package ID must be greater than 0")
        Long packageId,

        // Full name of the customer purchasing the pass/package
        @NotBlank(message = "Customer name cannot be blank")
        String customerName,

        // Customer phone number
        @NotBlank(message = "Customer phone number cannot be blank")
        String customerPhone,

        // Customer email (optional)
        String customerEmail,

        // Member card code if the customer already has an account (e.g., FL-00012 or 12)
        String memberCode,

        // Payment method: CASH, CARD, VIETQR (Bank transfer)
        String paymentMethod,

        // Promotional voucher code (if any)
        String voucherCode,

        // Discount amount
        BigDecimal discountAmount,

        // Actual total amount collected after discount
        BigDecimal totalPrice,

        // Receptionist notes
        String notes,

        // Optional: Automatically check-in immediately after purchase (very convenient for customers buying a day pass to work out right away)
        Boolean autoCheckIn
) {}