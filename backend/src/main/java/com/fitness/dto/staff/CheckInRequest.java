package com.fitness.dto.staff;

import jakarta.validation.constraints.NotNull;

public record CheckInRequest(
        @NotNull(message = "Member ID (userId) cannot be null")
        Long userId,

        // Optional: if null, the system automatically finds the member's active non-expired workout package
        Long enrollmentId,

        // Scan method: "QR", "SCANNER", or "MANUAL" (default "QR")
        String method,

        // Required when method = QR/SCANNER: dynamic token FL2.<userId>.<exp>.<sig>
        String qrToken
) {}