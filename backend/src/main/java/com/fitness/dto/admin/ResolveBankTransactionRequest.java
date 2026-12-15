package com.fitness.dto.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ResolveBankTransactionRequest(
        @NotBlank(message = "Please select an action")
        @Pattern(regexp = "REACTIVATED|REFUNDED", message = "Action only accepts REACTIVATED or REFUNDED")
        String action,

        @Size(max = 1000, message = "Note must not exceed 1000 characters")
        String note
) {}