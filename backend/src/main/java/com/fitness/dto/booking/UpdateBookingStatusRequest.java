package com.fitness.dto.booking;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateBookingStatusRequest(
        @NotBlank @Pattern(regexp = "(?i)CONFIRMED|CANCELLED|REJECTED|PENDING") String status,
        @Size(max = 500, message = "Rejection reason must not exceed 500 characters") String rejectReason
) {
    public UpdateBookingStatusRequest(String status) {
        this(status, null);
    }
}