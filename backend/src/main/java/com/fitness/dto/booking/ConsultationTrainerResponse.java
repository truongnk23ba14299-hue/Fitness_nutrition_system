package com.fitness.dto.booking;

public record ConsultationTrainerResponse(
        Long trainerId,
        String fullName,
        String specialty,
        String avatarUrl,
        String relationType
) {}
