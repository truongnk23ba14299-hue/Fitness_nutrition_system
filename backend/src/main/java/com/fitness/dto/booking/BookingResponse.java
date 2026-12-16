package com.fitness.dto.booking;

import com.fitness.model.Booking;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record BookingResponse(
        Long id,
        Long userId,
        String userName,
        String userEmail,
        Long trainerId,
        String trainerName,
        LocalDateTime bookingDateTime,
        String timeSlot,
        String scheduleDays,
        Integer durationWeeks,
        LocalDate endDate,
        String note,
        String status,
        String trainerNote,
        String rejectReason,
        String approvedByName,
        LocalDateTime completedAt
) {
    public static BookingResponse fromEntity(Booking booking) {
        if (booking == null) {
            return null;
        }

        Long userId = booking.getUser() != null ? booking.getUser().getId() : null;
        String userName = booking.getUser() != null ? booking.getUser().getFullName() : null;
        String userEmail = booking.getUser() != null ? booking.getUser().getEmail() : null;

        Long trainerId = booking.getTrainer() != null ? booking.getTrainer().getId() : null;
        String trainerName = booking.getTrainer() != null ? booking.getTrainer().getFullName() : null;
        String approvedByName = booking.getApprovedBy() != null ? booking.getApprovedBy().getFullName() : null;

        return new BookingResponse(
                booking.getId(),
                userId,
                userName,
                userEmail,
                trainerId,
                trainerName,
                booking.getBookingDateTime(),
                booking.getTimeSlot(),
                booking.getScheduleDays(),
                booking.getDurationWeeks(),
                booking.getEndDate(),
                booking.getNote(),
                booking.getStatus(),
                booking.getTrainerNote(),
                booking.getRejectReason(),
                approvedByName,
                booking.getCompletedAt()
        );
    }

    public static BookingResponse fromEntityPublic(Booking booking) {
        if (booking == null) {
            return null;
        }
        Long trainerId = booking.getTrainer() != null ? booking.getTrainer().getId() : null;
        String trainerName = booking.getTrainer() != null ? booking.getTrainer().getFullName() : null;

        return new BookingResponse(
                booking.getId(),
                null,
                null,
                null,
                trainerId,
                trainerName,
                booking.getBookingDateTime(),
                booking.getTimeSlot(),
                booking.getScheduleDays(),
                booking.getDurationWeeks(),
                booking.getEndDate(),
                null,
                booking.getStatus(),
                null,
                null,
                null,
                booking.getCompletedAt()
        );
    }
}
