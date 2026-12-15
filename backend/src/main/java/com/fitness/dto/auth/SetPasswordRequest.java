package com.fitness.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SetPasswordRequest(
        @NotBlank(message = "New password must not be blank")
        @Size(min = 6, max = 100, message = "New password must be between 6 and 100 characters")
        String newPassword,

        @NotBlank(message = "Confirm new password must not be blank")
        String confirmPassword
) {}