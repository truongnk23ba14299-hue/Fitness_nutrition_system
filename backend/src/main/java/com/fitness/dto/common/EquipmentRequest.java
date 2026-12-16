package com.fitness.dto.common;

import jakarta.validation.constraints.NotBlank;

public record EquipmentRequest(
        @NotBlank(message = "Equipment name is required")
        String name,
        String brand,
        String imageUrl,
        String videoUrl,

        @NotBlank(message = "Exercise instructions are required")
        String workoutGuide,

        @NotBlank(message = "Please enter the target muscle group")
        String targetMuscle
) {}