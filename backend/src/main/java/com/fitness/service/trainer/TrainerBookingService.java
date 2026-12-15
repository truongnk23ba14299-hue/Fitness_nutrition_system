package com.fitness.service.trainer;

import com.fitness.dto.booking.*;
import com.fitness.dto.trainer.BlockedSlotRequest;
import com.fitness.model.*;
import com.fitness.repository.*;
import com.fitness.service.util.PtScheduleSlots;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
public class TrainerBookingService {
    private static final List<String> ACTIVE = List.of("PENDING", "CONFIRMED");
    private final BookingRepository bookings;
    private final TrainerRepository trainers;
    private final UserRepository users;
    private final TrainerReviewRepository reviews;
    private final TrainerBlockedSlotRepository blockedSlots;
    private final NotificationRepository notifications;
    private final PackageEnrollmentRepository enrollments;

    public TrainerBookingService(BookingRepository bookings, TrainerRepository trainers,
            UserRepository users, TrainerReviewRepository reviews,
            TrainerBlockedSlotRepository blockedSlots, NotificationRepository notifications,
            PackageEnrollmentRepository enrollments) {
        this.bookings = bookings; this.trainers = trainers; this.users = users;
        this.reviews = reviews; this.blockedSlots = blockedSlots;
        this.notifications = notifications; this.enrollments = enrollments;
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> getTrainerReviews(Long trainerId) {
        if (!trainers.existsById(trainerId)) throw notFound("Trainer not found");
        return reviews.findByTrainer_IdOrderByCreatedAtDesc(trainerId).stream()
                .map(ReviewResponse::fromEntity).toList();
    }

    @Transactional(readOnly = true)
    public ReviewResponse getBookingReview(Long bookingId, String email) {
        User user = currentUser(email);
        Booking booking = booking(bookingId);
        if (!booking.getUser().getId().equals(user.getId())) throw forbidden("You do not have permission to view the review for this session");
        return reviews.findByBooking_Id(bookingId).map(ReviewResponse::fromEntity)
                .orElseThrow(() -> notFound("This session has not been reviewed yet"));
    }

    @Transactional
    public ReviewResponse createReview(Long bookingId, ReviewRequest request, String email) {
        User user = currentUser(email);
        Booking booking = booking(bookingId);
        if (!booking.getUser().getId().equals(user.getId())) throw forbidden("You can only review your own training session");
        if (!"COMPLETED".equalsIgnoreCase(booking.getStatus())) throw badRequest("Only completed training sessions can be reviewed");
        if (reviews.existsByBooking_Id(bookingId)) throw new ResponseStatusException(HttpStatus.CONFLICT, "This session has already been reviewed");
        TrainerReview review = TrainerReview.builder().booking(booking).trainer(booking.getTrainer())
                .user(user).rating(request.rating()).comment(request.comment()).build();
        TrainerReview saved = reviews.save(review);
        recalculateTrainerRating(booking.getTrainer());
        return ReviewResponse.fromEntity(saved);
    }

    @Transactional
    public ReviewResponse updateReview(Long bookingId, ReviewRequest request, String email) {
        User user = currentUser(email);
        Booking booking = booking(bookingId);
        if (!booking.getUser().getId().equals(user.getId())) {
            throw forbidden("You can only edit the review for your own training session");
        }
        if (!"COMPLETED".equalsIgnoreCase(booking.getStatus())) {
            throw badRequest("Reviews can only be edited for completed training sessions");
        }
        TrainerReview review = reviews.findByBooking_Id(bookingId)
                .orElseThrow(() -> notFound("This session does not have a review to update yet"));
        review.setRating(request.rating());
        review.setComment(request.comment());
        review.setUpdatedAt(LocalDateTime.now());
        TrainerReview saved = reviews.save(review);
        recalculateTrainerRating(booking.getTrainer());
        return ReviewResponse.fromEntity(saved);
    }

    private void recalculateTrainerRating(Trainer trainer) {
        List<TrainerReview> all = reviews.findByTrainer_Id(trainer.getId());
        double average = all.stream().mapToInt(TrainerReview::getRating).average().orElse(0.0);
        trainer.setRating(Math.round(average * 100.0) / 100.0);
        trainers.save(trainer);
    }

    @Transactional
    public BookingResponse updateStatus(Long id, UpdateBookingStatusRequest request, String email) {
        User actor = currentUser(email); requireStaff(actor);
        Booking b = booking(id);
        return applyStatusTransition(b, request, actor);
    }

    @Transactional
    public BookingResponse updateStatusByTrainer(Long id, UpdateBookingStatusRequest request, String email) {
        User actor = currentUser(email);
        Trainer trainer = trainers.findByUser_Id(actor.getId())
                .orElseThrow(() -> forbidden("Account is not linked to a trainer profile"));
        Booking b = booking(id);
        if (!b.getTrainer().getId().equals(trainer.getId())) {
            throw forbidden("You do not have permission to manage another trainer's schedule");
        }
        String targetStatus = request.status().toUpperCase(Locale.ROOT);
        if (!"CONFIRMED".equals(targetStatus) && !"REJECTED".equals(targetStatus) && !"CANCELLED".equals(targetStatus)) {
            throw badRequest("Trainers can only confirm (CONFIRMED), reject (REJECTED), or cancel (CANCELLED) sessions");
        }
        return applyStatusTransition(b, request, actor);
    }

    private BookingResponse applyStatusTransition(Booking b, UpdateBookingStatusRequest request, User actor) {
        String status = request.status().toUpperCase(Locale.ROOT);
        if ("COMPLETED".equalsIgnoreCase(b.getStatus())) {
            throw badRequest("Cannot change the status of a completed session");
        }
        if ("CONFIRMED".equals(status)) {
            ensureCapacityAndNoOverlapForConfirm(b);
            b.setRejectReason(null);
            b.setApprovedBy(actor);
        } else if ("REJECTED".equals(status)) {
            b.setRejectReason(request.rejectReason() == null || request.rejectReason().isBlank()
                    ? "Trainer / Receptionist cannot accommodate this time slot"
                    : request.rejectReason().trim());
            b.setApprovedBy(actor);
        }
        b.setStatus(status);
        Booking saved = bookings.save(b);
        notifyClientOnStatusChange(saved, status);
        return BookingResponse.fromEntity(saved);
    }

    private void ensureCapacityAndNoOverlapForConfirm(Booking target) {
        Trainer trainer = target.getTrainer();
        int maxClasses = (trainer.getMaxClasses() != null && trainer.getMaxClasses() > 0) ? trainer.getMaxClasses() : 5;
        List<Booking> active = bookings.findByTrainer_IdAndStatusInOrderByBookingDateTimeAsc(trainer.getId(), ACTIVE)
                .stream()
                .filter(other -> !other.getId().equals(target.getId()))
                .toList();
        if (active.size() >= maxClasses) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Trainer " + trainer.getFullName() + " has reached the maximum of " + maxClasses + "/" + maxClasses + " active classes");
        }
        String targetSlot = resolveSlotCode(target);
        if (targetSlot == null) return;
        String targetDays = target.getScheduleDays() != null ? target.getScheduleDays() : "DAILY";
        LocalDate targetStart = target.getBookingDateTime() != null ? target.getBookingDateTime().toLocalDate() : LocalDate.now();
        for (Booking other : active) {
            String otherSlot = resolveSlotCode(other);
            if (targetSlot.equals(otherSlot)) {
                String otherDays = other.getScheduleDays() != null ? other.getScheduleDays() : "DAILY";
                boolean dateOverlaps = other.getEndDate() == null || !other.getEndDate().isBefore(targetStart);
                if (dateOverlaps && PtScheduleSlots.daysOverlap(targetDays, otherDays)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Time slot " + targetSlot + " (" + targetDays + ") overlaps with class #" + other.getId());
                }
            }
        }
    }

    private String resolveSlotCode(Booking b) {
        if (b.getTimeSlot() != null && !b.getTimeSlot().isBlank()) return b.getTimeSlot();
        if (b.getBookingDateTime() == null) return null;
        var matched = PtScheduleSlots.matchByStartTime(b.getBookingDateTime().toLocalTime());
        return matched != null ? matched.code() : null;
    }

    private void notifyClientOnStatusChange(Booking saved, String status) {
        if (saved.getUser() == null) return;
        String slotInfo = saved.getTimeSlot() != null ? saved.getTimeSlot() : "";
        String daysInfo = saved.getScheduleDays() != null ? saved.getScheduleDays() : "";
        if ("CONFIRMED".equals(status)) {
            notifications.save(Notification.builder()
                    .user(saved.getUser())
                    .type("BOOKING")
                    .severity("INFO")
                    .title("PT schedule confirmed")
                    .message("Your training schedule with Trainer " + saved.getTrainer().getFullName()
                            + (!slotInfo.isEmpty() ? " (" + daysInfo + " · " + slotInfo + ")" : "")
                            + " has been confirmed.")
                    .link("/client/my-bookings")
                    .build());
        } else if ("REJECTED".equals(status)) {
            notifications.save(Notification.builder()
                    .user(saved.getUser())
                    .type("BOOKING")
                    .severity("WARNING")
                    .title("PT booking request rejected")
                    .message("Request #" + saved.getId() + " with Trainer " + saved.getTrainer().getFullName()
                            + " was rejected. Reason: " + (saved.getRejectReason() != null ? saved.getRejectReason() : "Schedule conflict"))
                    .link("/client/my-bookings")
                    .build());
        }
    }

    @Transactional
    public BookingResponse reschedule(Long id, RescheduleBookingRequest request, String email) {
        User actor = currentUser(email); requireStaff(actor);
        Booking b = booking(id);
        if (!ACTIVE.contains(b.getStatus().toUpperCase(Locale.ROOT))) {
            throw badRequest("Only pending or confirmed schedules can be rescheduled");
        }

        PtScheduleSlots.SlotDef slotDef = (request.timeSlot() != null && !request.timeSlot().isBlank())
                ? PtScheduleSlots.findByCode(request.timeSlot())
                : PtScheduleSlots.matchByStartTime(request.bookingDateTime().toLocalTime());
        if (slotDef == null) {
            throw badRequest("The new time slot must belong to 1 of the gym's 6 fixed 90-minute time slots");
        }

        LocalDate newStartDate = request.bookingDateTime().toLocalDate();
        LocalDateTime exactSlot = newStartDate.atTime(slotDef.startTime());
        if (!exactSlot.isAfter(LocalDateTime.now())) {
            throw badRequest("The new time must be in the future");
        }

        String rawDays = (request.scheduleDays() != null && !request.scheduleDays().isBlank())
                ? request.scheduleDays()
                : (b.getScheduleDays() != null ? b.getScheduleDays() : "MON,WED,FRI");
        String newScheduleDays = PtScheduleSlots.normalizeScheduleDays(rawDays);
        if (newScheduleDays == null) {
            throw badRequest("Invalid weekly schedule");
        }

        // Check for time slot + weekly schedule overlap with the trainer's other classes
        List<Booking> trainerActive = bookings.findByTrainer_IdAndStatusInOrderByBookingDateTimeAsc(b.getTrainer().getId(), ACTIVE)
                .stream()
                .filter(other -> !other.getId().equals(id))
                .toList();
        for (Booking other : trainerActive) {
            String otherSlot = resolveSlotCode(other);
            if (slotDef.code().equals(otherSlot)) {
                String otherDays = other.getScheduleDays() != null ? other.getScheduleDays() : "DAILY";
                boolean dateOverlaps = other.getEndDate() == null || !other.getEndDate().isBefore(newStartDate);
                if (dateOverlaps && PtScheduleSlots.daysOverlap(newScheduleDays, otherDays)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Trainer already has class #" + other.getId() + " at time slot " + slotDef.code() + " (" + otherDays + ")");
                }
            }
        }

        // Check for time slot + weekly schedule overlap with the member's own other classes
        if (b.getUser() != null) {
            List<Booking> clientActive = bookings.findByUser_IdAndStatusInOrderByBookingDateTimeDesc(b.getUser().getId(), ACTIVE)
                    .stream()
                    .filter(other -> !other.getId().equals(id))
                    .toList();
            for (Booking other : clientActive) {
                String otherSlot = resolveSlotCode(other);
                if (slotDef.code().equals(otherSlot)) {
                    String otherDays = other.getScheduleDays() != null ? other.getScheduleDays() : "DAILY";
                    boolean dateOverlaps = other.getEndDate() == null || !other.getEndDate().isBefore(newStartDate);
                    if (dateOverlaps && PtScheduleSlots.daysOverlap(newScheduleDays, otherDays)) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT,
                                "Member already has class #" + other.getId() + " at time slot " + slotDef.code() + " (" + otherDays + ")");
                    }
                }
            }
        }

        LocalDateTime hourSlot = exactSlot.withMinute(0).withSecond(0).withNano(0);
        boolean slotBlocked = blockedSlots.findByTrainer_IdAndSlotStart(b.getTrainer().getId(), exactSlot).isPresent()
                || (!exactSlot.equals(hourSlot)
                    && blockedSlots.findByTrainer_IdAndSlotStart(b.getTrainer().getId(), hourSlot).isPresent());
        if (slotBlocked) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The trainer has blocked this time slot");
        }

        b.setBookingDateTime(exactSlot);
        b.setTimeSlot(slotDef.code());
        b.setScheduleDays(newScheduleDays);
        if (b.getDurationWeeks() != null && b.getDurationWeeks() > 0) {
            b.setEndDate(newStartDate.plusWeeks(b.getDurationWeeks()));
        }
        Booking saved = bookings.save(b);

        if (saved.getUser() != null) {
            notifications.save(Notification.builder()
                    .user(saved.getUser())
                    .type("BOOKING")
                    .severity("INFO")
                    .title("PT schedule #" + saved.getId() + " has been rescheduled")
                    .message("Your training schedule with Trainer " + saved.getTrainer().getFullName()
                            + " has been moved to " + newScheduleDays + " · " + slotDef.code() + " starting " + newStartDate + ".")
                    .link("/client/my-bookings")
                    .build());
        }
        if (saved.getTrainer() != null && saved.getTrainer().getUser() != null) {
            String clientName = saved.getUser() != null ? saved.getUser().getFullName() : "Member";
            notifications.save(Notification.builder()
                    .user(saved.getTrainer().getUser())
                    .type("BOOKING")
                    .severity("INFO")
                    .title("PT class #" + saved.getId() + " was rescheduled by receptionist")
                    .message(clientName + "'s class has been moved to " + newScheduleDays + " · " + slotDef.code() + " starting " + newStartDate + ".")
                    .link("/trainer/sessions")
                    .build());
        }
        return BookingResponse.fromEntity(saved);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getTrainerBookings(String email) {
        Trainer trainer = currentTrainer(email);
        return bookings.findByTrainer_IdOrderByBookingDateTimeAsc(trainer.getId()).stream()
                .map(BookingResponse::fromEntity).toList();
    }

    @Transactional
    public BookingResponse completeBooking(Long id, CompleteBookingRequest request, String email) {
        Trainer trainer = currentTrainer(email); Booking b = booking(id);
        if (!b.getTrainer().getId().equals(trainer.getId())) throw forbidden("You do not have permission to update another trainer's schedule");
        if (!"CONFIRMED".equalsIgnoreCase(b.getStatus())) throw badRequest("Only confirmed schedules can be completed");
        b.setStatus("COMPLETED"); b.setCompletedAt(LocalDateTime.now());
        b.setTrainerNote(request == null ? null : request.trainerNote());
        deductPtSessionIfAvailable(b);
        Booking saved = bookings.save(b);
        if (saved.getUser() != null) {
            notifications.save(Notification.builder()
                    .user(saved.getUser())
                    .type("BOOKING")
                    .severity("INFO")
                    .title("PT session completed")
                    .message("Your session with Trainer " + trainer.getFullName() + " is complete. You can now rate the session quality.")
                    .link("/client/my-bookings")
                    .build());
        }
        return BookingResponse.fromEntity(saved);
    }

    private void deductPtSessionIfAvailable(Booking b) {
        PackageEnrollment enrollment = b.getEnrollment();
        if (enrollment == null && b.getUser() != null) {
            enrollment = enrollments.findByUserIdOrderByCreatedAtDesc(b.getUser().getId()).stream()
                    .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                    .filter(e -> e.getPtSessionsRemaining() != null && e.getPtSessionsRemaining() > 0)
                    .filter(e -> e.getTrainer() == null || e.getTrainer().getId().equals(b.getTrainer().getId()))
                    .findFirst()
                    .orElse(null);
        }
        if (enrollment != null && enrollment.getPtSessionsRemaining() != null && enrollment.getPtSessionsRemaining() > 0) {
            enrollment.setPtSessionsRemaining(enrollment.getPtSessionsRemaining() - 1);
            enrollments.save(enrollment);
        }
    }

    @Transactional
    public String updateBlockedSlot(BlockedSlotRequest request, String email) {
        Trainer trainer = currentTrainer(email);
        LocalDateTime start = request.slotStart();
        if (!start.isAfter(LocalDateTime.now())) throw badRequest("Time slot must be in the future");
        if (Boolean.TRUE.equals(request.blocked())) {
            if (bookings.existsByTrainer_IdAndBookingDateTimeAndStatusIn(trainer.getId(), start, ACTIVE))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot block a time slot that already has a booking");
            TrainerBlockedSlot slot = blockedSlots.findByTrainer_IdAndSlotStart(trainer.getId(), start)
                    .orElseGet(() -> TrainerBlockedSlot.builder().trainer(trainer).slotStart(start).build());
            slot.setReason(request.reason()); blockedSlots.save(slot);
            return "Blocked time slot " + start;
        }
        blockedSlots.findByTrainer_IdAndSlotStart(trainer.getId(), start).ifPresent(blockedSlots::delete);
        return "Unblocked time slot " + start;
    }

    private User currentUser(String email) {
        if (email == null || email.isBlank()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "You are not logged in");
        return users.findByLoginId(email).orElseThrow(() -> notFound("Account not found"));
    }
    private Trainer currentTrainer(String email) {
        User u = currentUser(email);
        return trainers.findByUser_Id(u.getId())
                .orElseThrow(() -> forbidden("Account is not linked to a trainer profile"));
    }
    private Booking booking(Long id) { return bookings.findByIdWithDetails(id).orElseThrow(() -> notFound("Booking not found with ID " + id)); }
    private void requireStaff(User u) {
        String role = u.getRole() == null ? "" : u.getRole().toUpperCase(Locale.ROOT);
        if (!(role.contains("ADMIN") || role.contains("STAFF") || role.contains("RECEPTIONIST"))) throw forbidden("Only STAFF or ADMIN have permission to perform this action");
    }
    private ResponseStatusException notFound(String m) { return new ResponseStatusException(HttpStatus.NOT_FOUND, m); }
    private ResponseStatusException forbidden(String m) { return new ResponseStatusException(HttpStatus.FORBIDDEN, m); }
    private ResponseStatusException badRequest(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
}