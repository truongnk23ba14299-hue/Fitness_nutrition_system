package com.fitness.dto.common;

import java.time.LocalDateTime;

public record EquipmentDetailResponse(
        Long id,
        String name,
        String brand,
        String imageUrl,
        String videoUrl,      // Link video hướng dẫn (YouTube/Vimeo/mp4)
        String workoutGuide,
        String targetMuscle,
        LocalDateTime createdAt
) {}