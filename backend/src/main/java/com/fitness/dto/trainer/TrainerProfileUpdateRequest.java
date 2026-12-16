package com.fitness.dto.trainer;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/**
- Data self-updated by Trainer: Personal bio and years of experience.
- Any field not sent (null) will retain its previous value.
 */
public record TrainerProfileUpdateRequest(
        @Size(max = 2000, message = "Personal bio must not exceed 2000 characters")
        String bio,

        @Min(value = 0, message = "Experience cannot be negative")
        @Max(value = 60, message = "Maximum experience is 60 years")
        Integer experienceYears
) {}