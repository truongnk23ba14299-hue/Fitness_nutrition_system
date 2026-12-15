package com.fitness.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
- Registration Step 2: verify the 6-digit OTP code sent via email to activate the account.
 */
public record RegisterVerifyOtpRequest(
        @NotBlank(message = "Email must not be blank")
        @Email(message = "Invalid email format")
        @Size(max = 150, message = "Email must not exceed 150 characters")
        String email,

        @NotBlank(message = "Please enter the OTP code")
        @Pattern(regexp = "^\\d{6}$", message = "OTP code must consist of exactly 6 digits")
        String otp
) {}