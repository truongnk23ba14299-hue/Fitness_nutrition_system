package com.fitness.dto.membership;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

@JsonIgnoreProperties(ignoreUnknown = true) // Ignore any extra fields sent by the Frontend
public record EnrollmentRequest(

        // ID of the workout package the user wants to enroll in
        @NotNull(message = "Workout package ID cannot be null")
        @Positive(message = "Workout package ID must be greater than 0")
        Long packageId,

        // Start date of the workout package (defaults to the current date if not provided)
        LocalDate startDate,

        // Personal trainer ID (optional)
        @Positive(message = "Trainer ID must be greater than 0")
        Long trainerId,

        // Additional user notes, maximum 500 characters
        @Size(max = 500, message = "Notes must not exceed 500 characters")
        String notes,

        String paymentMethod,
        String voucherCode,
        BigDecimal discountAmount,
        BigDecimal totalPrice
) {}