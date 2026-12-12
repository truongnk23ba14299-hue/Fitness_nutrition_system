package com.fitness.dto.common;

public record EquipmentResponse(
        Long id,
        String name,
        String brand,
        String imageUrl,
        String videoUrl,      // Link video hướng dẫn (YouTube/Vimeo/mp4)
        String targetMuscle,
        String workoutGuide
) {}
