package com.fitness.dto.admin;

import com.fitness.model.EnrollmentStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateEnrollmentStatusRequest(
        @NotNull(message = "New status cannot be null (ACTIVE, EXPIRED, CANCELLED)")
        EnrollmentStatus status
) {}