package com.fitness.dto.membership;

public record PackageStatisticsResponse(
        Long packageId,
        String packageTitle,
        Boolean isActive,
        long activeStudents,
        long totalEnrollments
) {}