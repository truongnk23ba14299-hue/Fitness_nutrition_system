package com.fitness.service.scheduler;

import com.fitness.model.Booking;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.Notification;
import com.fitness.model.PackageEnrollment;
import com.fitness.repository.BookingRepository;
import com.fitness.repository.NotificationRepository;
import com.fitness.repository.PackageEnrollmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
- Periodic lifecycle maintenance for workout packages & PT courses:
- - Transition overdue workout packages past endDate from ACTIVE -> EXPIRED
- - Complete CONFIRMED PT courses past endDate to free up class capacity for trainers
- - Auto-cancel PENDING requests past their start time without approval
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class LifecycleMaintenanceScheduler {

    private final PackageEnrollmentRepository packageEnrollmentRepository;
    private final BookingRepository bookingRepository;
    private final NotificationRepository notificationRepository;

    @Scheduled(fixedDelay = 30 * 60_000)
    @Transactional
    public void runMaintenance() {
        LocalDate today = LocalDate.now();
        LocalDateTime now = LocalDateTime.now();

        int expiredEnrollments = expireOverdueEnrollments(today);
        int completedCourses = completeFinishedCourses(today);
        int cancelledPending = cancelStalePendingBookings(now);

        if (expiredEnrollments > 0 || completedCourses > 0 || cancelledPending > 0) {
            log.info("[LifecycleScheduler] Processed: {} expired workout packages, {} completed PT courses, {} overdue PENDING requests",
                    expiredEnrollments, completedCourses, cancelledPending);
        }
    }

    public int expireOverdueEnrollments(LocalDate today) {
        List<PackageEnrollment> overdue =
                packageEnrollmentRepository.findByStatusAndEndDateBefore(EnrollmentStatus.ACTIVE, today);
        if (overdue.isEmpty()) {
            return 0;
        }
        for (PackageEnrollment enrollment : overdue) {
            enrollment.setStatus(EnrollmentStatus.EXPIRED);
        }
        packageEnrollmentRepository.saveAll(overdue);
        return overdue.size();
    }

    public int completeFinishedCourses(LocalDate today) {
        List<Booking> finished = bookingRepository.findByStatusAndEndDateBefore("CONFIRMED", today);
        if (finished.isEmpty()) {
            return 0;
        }
        LocalDateTime completedAt = LocalDateTime.now();
        for (Booking booking : finished) {
            booking.setStatus("COMPLETED");
            if (booking.getCompletedAt() == null) {
                booking.setCompletedAt(completedAt);
            }
        }
        bookingRepository.saveAll(finished);
        return finished.size();
    }

    public int cancelStalePendingBookings(LocalDateTime now) {
        List<Booking> stale = bookingRepository.findByStatusAndBookingDateTimeBefore("PENDING", now);
        if (stale.isEmpty()) {
            return 0;
        }
        for (Booking booking : stale) {
            booking.setStatus("CANCELLED");
            booking.setRejectReason("Automatically cancelled because the start time passed without confirmation");
            if (booking.getUser() != null) {
                notificationRepository.save(Notification.builder()
                        .user(booking.getUser())
                        .type("BOOKING")
                        .severity("WARNING")
                        .title("PT booking request automatically cancelled")
                        .message("Request #" + booking.getId()
                                + " was automatically cancelled because the start date/time passed without confirmation.")
                        .link("/client/my-bookings")
                        .build());
            }
        }
        bookingRepository.saveAll(stale);
        return stale.size();
    }
}