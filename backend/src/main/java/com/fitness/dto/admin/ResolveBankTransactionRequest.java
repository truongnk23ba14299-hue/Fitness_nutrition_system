package com.fitness.dto.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ResolveBankTransactionRequest(
        @NotBlank(message = "Please select a resolution action")
        @Pattern(regexp = "REACTIVATED|REFUNDED", message = "Resolution action must be REACTIVATED or REFUNDED")
        String action,

        @Size(max = 1000, message = "Note must be at most 1000 characters")
        String note
) {}
