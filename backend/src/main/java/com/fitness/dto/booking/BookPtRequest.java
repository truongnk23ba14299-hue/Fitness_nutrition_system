package com.fitness.dto.booking;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record BookPtRequest(
        @Positive(message = "userId must be greater than 0")
        Long userId,

        @NotNull(message = "trainerId cannot be null")
        @Positive(message = "trainerId must be greater than 0")
        Long trainerId,

        // Backward compatibility if client sends bookingDateTime directly
        LocalDateTime bookingDateTime,

        // PT course model: fixed time slot (e.g., "08:00-09:30"), weekly schedule ("MON,WED,FRI"), duration in weeks
        @Size(max = 20, message = "Invalid time slot")
        String timeSlot,

        @Size(max = 40, message = "Invalid weekly schedule")
        String scheduleDays,

        @Min(value = 1, message = "Minimum course duration is 1 week")
        @Max(value = 52, message = "Maximum course duration is 52 weeks")
        Integer durationWeeks,

        LocalDate startDate,

        @Size(max = 1000, message = "Note must not exceed 1000 characters")
        String note
) {}