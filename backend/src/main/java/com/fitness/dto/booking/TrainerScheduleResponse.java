package com.fitness.dto.booking;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public record TrainerScheduleResponse(
        Long trainerId,
        String trainerName,
        LocalDate date,
        Integer maxClasses,
        Long activeClasses,
        Long remainingClasses,
        List<ScheduleSlot> slots,
        List<BookingResponse> busyBookings
) {
    public record ScheduleSlot(
            String code,
            LocalTime startTime,
            LocalTime endTime,
            boolean available,
            String status,
            List<String> occupiedDays
    ) {}
}
