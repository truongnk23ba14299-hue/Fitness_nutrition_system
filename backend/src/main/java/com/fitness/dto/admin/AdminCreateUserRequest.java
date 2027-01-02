package com.fitness.dto.admin;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record AdminCreateUserRequest(
        @NotBlank(message = "Full name must not be blank")
        @Size(max = 100, message = "Full name must not exceed 100 characters")
        String fullName,

        // Must contain a letter so a username can never be mistaken for a phone number at login
        @Pattern(regexp = "^$|^(?=.*[A-Za-z])[A-Za-z0-9._]{4,30}$",
                message = "Username must be 4-30 letters, digits, dots or underscores, with at least one letter")
        String username,

        @Email(message = "Invalid email format")
        @Size(max = 150, message = "Email must not exceed 150 characters")
        String email,

        String phone,

        @NotBlank(message = "Role must not be blank")
        String role,

        @NotBlank(message = "Password must not be blank")
        @Size(min = 6, max = 72, message = "Password must be between 6 and 72 characters")
        String password,

        Boolean mustChangePassword
) {}
