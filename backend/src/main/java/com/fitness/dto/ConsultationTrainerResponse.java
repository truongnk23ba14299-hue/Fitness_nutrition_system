package com.fitness.dto;

public record ConsultationTrainerResponse(
        Long trainerId,
        String fullName,
        String specialty,
        String avatarUrl,
        String relationType
) {}
