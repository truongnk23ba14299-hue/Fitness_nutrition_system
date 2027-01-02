package com.fitness.dto.admin;

import jakarta.validation.constraints.NotBlank;

public record UpdateSampleMenuStatusRequest(
        @NotBlank(message = "Status is required")
        String status
) {}
