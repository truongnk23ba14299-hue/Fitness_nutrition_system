package com.fitness.dto.booking;

import com.fitness.model.Booking;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record BookPtResponse(
        Long id,
        Long userId,
        Long trainerId,
        String trainerName,
        LocalDateTime bookingDateTime,
        String timeSlot,
        String scheduleDays,
        Integer durationWeeks,
        LocalDate endDate,
        String note,
        String status
) {
    public static BookPtResponse fromEntity(Booking booking) {
        return new BookPtResponse(
                booking.getId(),
                booking.getUserId(),
                booking.getTrainer().getId(),
                booking.getTrainer().getFullName(),
                booking.getBookingDateTime(),
                booking.getTimeSlot(),
                booking.getScheduleDays(),
                booking.getDurationWeeks(),
                booking.getEndDate(),
                booking.getNote(),
                booking.getStatus()
        );
    }
}
