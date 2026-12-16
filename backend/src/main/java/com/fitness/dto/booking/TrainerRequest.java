package com.fitness.dto.booking;

import jakarta.validation.constraints.*;

public record TrainerRequest(
        @NotBlank(message = "Trainer full name cannot be blank")
        @Size(max = 100, message = "Full name must not exceed 100 characters")
        String fullName,

        @NotBlank(message = "Specialty cannot be blank (e.g., Gym, Yoga, Bodybuilding)")
        @Size(max = 100, message = "Specialty must not exceed 100 characters")
        String specialty,

        @NotNull(message = "Years of experience cannot be null")
        @Min(value = 0, message = "Years of experience must be 0 or greater")
        @Max(value = 50, message = "Invalid years of experience")
        Integer experienceYears,

        @Size(max = 2000, message = "Bio must not exceed 2000 characters")
        String bio,

        @Size(max = 255, message = "Avatar URL must not exceed 255 characters")
        String avatarUrl,

        @DecimalMin(value = "0.0", message = "Minimum rating is 0.0")
        @DecimalMax(value = "5.0", message = "Maximum rating is 5.0")
        Double rating,

        Boolean isActive,

        Long userId,

        @Min(value = 1, message = "Maximum classes must be at least 1")
        @Max(value = 50, message = "Maximum classes must not exceed 50")
        Integer maxClasses
) {}