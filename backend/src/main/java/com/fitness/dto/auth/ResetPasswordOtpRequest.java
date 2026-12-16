package com.fitness.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
- Verify OTP and set a new password.
 */
public record ResetPasswordOtpRequest(
        @NotBlank(message = "Email must not be blank")
        @Email(message = "Invalid email format")
        @Size(max = 150, message = "Email must not exceed 150 characters")
        String email,

        @NotBlank(message = "Please enter the OTP code")
        @Pattern(regexp = "^\\d{6}$", message = "OTP code must consist of exactly 6 digits")
        String otp,

        @NotBlank(message = "New password must not be blank")
        @Size(min = 6, max = 100, message = "Password must be between 6 and 100 characters")
        String newPassword,

        @NotBlank(message = "Please confirm your new password")
        String confirmPassword
) {}