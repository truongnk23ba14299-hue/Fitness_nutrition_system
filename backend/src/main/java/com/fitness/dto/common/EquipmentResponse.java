package com.fitness.dto.common;

public record EquipmentResponse(
        Long id,
        String name,
        String brand,
        String imageUrl,
        String videoUrl,      
        String targetMuscle,
        String workoutGuide
) {}
