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
        if (!trainers.existsById(trainerId)) throw notFound("Không tìm thấy HLV");
        return reviews.findByTrainer_IdOrderByCreatedAtDesc(trainerId).stream()
                .map(ReviewResponse::fromEntity).toList();
    }

    @Transactional(readOnly = true)
    public ReviewResponse getBookingReview(Long bookingId, String email) {
        User user = currentUser(email);
        Booking booking = booking(bookingId);
        if (!booking.getUser().getId().equals(user.getId())) throw forbidden("Bạn không có quyền xem đánh giá của buổi tập này");
        return reviews.findByBooking_Id(bookingId).map(ReviewResponse::fromEntity)
                .orElseThrow(() -> notFound("Buổi tập này chưa có đánh giá"));
    }

    @Transactional
    public ReviewResponse createReview(Long bookingId, ReviewRequest request, String email) {
        User user = currentUser(email);
        Booking booking = booking(bookingId);
        if (!booking.getUser().getId().equals(user.getId())) throw forbidden("Bạn chỉ có thể đánh giá buổi tập của mình");
        if (!"COMPLETED".equalsIgnoreCase(booking.getStatus())) throw badRequest("Chỉ có thể đánh giá buổi tập đã hoàn thành");
        if (reviews.existsByBooking_Id(bookingId)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Buổi tập này đã được đánh giá");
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
            throw forbidden("Bạn chỉ có thể chỉnh sửa đánh giá buổi tập của mình");
        }
        if (!"COMPLETED".equalsIgnoreCase(booking.getStatus())) {
            throw badRequest("Chỉ có thể chỉnh sửa đánh giá cho buổi tập đã hoàn thành");
        }
        TrainerReview review = reviews.findByBooking_Id(bookingId)
                .orElseThrow(() -> notFound("Buổi tập này chưa có đánh giá để cập nhật"));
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
                .orElseThrow(() -> forbidden("Tài khoản chưa được liên kết với hồ sơ HLV"));
        Booking b = booking(id);
        if (!b.getTrainer().getId().equals(trainer.getId())) {
            throw forbidden("Bạn không có quyền duyệt lịch của HLV khác");
        }
        String targetStatus = request.status().toUpperCase(Locale.ROOT);
        if (!"CONFIRMED".equals(targetStatus) && !"REJECTED".equals(targetStatus) && !"CANCELLED".equals(targetStatus)) {
            throw badRequest("HLV chỉ có thể xác nhận (CONFIRMED), từ chối (REJECTED) hoặc hủy (CANCELLED) lịch tập");
        }
        return applyStatusTransition(b, request, actor);
    }

    private BookingResponse applyStatusTransition(Booking b, UpdateBookingStatusRequest request, User actor) {
        String status = request.status().toUpperCase(Locale.ROOT);
        if ("COMPLETED".equalsIgnoreCase(b.getStatus())) {
            throw badRequest("Không thể đổi trạng thái buổi tập đã hoàn thành");
        }
        if ("CONFIRMED".equals(status)) {
            ensureCapacityAndNoOverlapForConfirm(b);
            b.setRejectReason(null);
            b.setApprovedBy(actor);
        } else if ("REJECTED".equals(status)) {
            b.setRejectReason(request.rejectReason() == null || request.rejectReason().isBlank()
                    ? "Huấn luyện viên / Lễ tân không thể sắp xếp vào khung giờ này"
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
                    "HLV " + trainer.getFullName() + " đã đủ " + maxClasses + "/" + maxClasses + " lớp đang hoạt động");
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
                            "Khung giờ " + targetSlot + " (" + targetDays + ") đã bị trùng với lớp #" + other.getId());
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
                    .message("Your training schedule with trainer " + saved.getTrainer().getFullName()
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
                    .message("Request #" + saved.getId() + " with trainer " + saved.getTrainer().getFullName()
                            + " was rejected. Reason: " + (saved.getRejectReason() != null ? saved.getRejectReason() : "Schedule not suitable"))
                    .link("/client/my-bookings")
                    .build());
        }
    }

    @Transactional
    public BookingResponse reschedule(Long id, RescheduleBookingRequest request, String email) {
        User actor = currentUser(email); requireStaff(actor);
        Booking b = booking(id);
        if (!ACTIVE.contains(b.getStatus().toUpperCase(Locale.ROOT))) {
            throw badRequest("Chỉ đổi giờ lịch đang chờ hoặc đã xác nhận");
        }

        PtScheduleSlots.SlotDef slotDef = (request.timeSlot() != null && !request.timeSlot().isBlank())
                ? PtScheduleSlots.findByCode(request.timeSlot())
                : PtScheduleSlots.matchByStartTime(request.bookingDateTime().toLocalTime());
        if (slotDef == null) {
            throw badRequest("Khung giờ mới phải thuộc 1 trong 6 khung giờ cố định 90 phút của phòng tập");
        }

        LocalDate newStartDate = request.bookingDateTime().toLocalDate();
        LocalDateTime exactSlot = newStartDate.atTime(slotDef.startTime());
        if (!exactSlot.isAfter(LocalDateTime.now())) {
            throw badRequest("Thời gian mới phải ở tương lai");
        }

        String rawDays = (request.scheduleDays() != null && !request.scheduleDays().isBlank())
                ? request.scheduleDays()
                : (b.getScheduleDays() != null ? b.getScheduleDays() : "MON,WED,FRI");
        String newScheduleDays = PtScheduleSlots.normalizeScheduleDays(rawDays);
        if (newScheduleDays == null) {
            throw badRequest("Lịch học theo tuần không hợp lệ");
        }

        // Kiểm tra trùng khung giờ + lịch tuần với các lớp khác của HLV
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
                            "HLV đã có lớp #" + other.getId() + " vào khung giờ " + slotDef.code() + " (" + otherDays + ")");
                }
            }
        }

        // Kiểm tra trùng khung giờ + lịch tuần với các lớp khác của chính học viên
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
                                "Học viên đã có lớp #" + other.getId() + " vào khung giờ " + slotDef.code() + " (" + otherDays + ")");
                    }
                }
            }
        }

        LocalDateTime hourSlot = exactSlot.withMinute(0).withSecond(0).withNano(0);
        boolean slotBlocked = blockedSlots.findByTrainer_IdAndSlotStart(b.getTrainer().getId(), exactSlot).isPresent()
                || (!exactSlot.equals(hourSlot)
                    && blockedSlots.findByTrainer_IdAndSlotStart(b.getTrainer().getId(), hourSlot).isPresent());
        if (slotBlocked) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "HLV đã khóa khung giờ này");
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
                    .title("PT booking #" + saved.getId() + " has been rescheduled")
                    .message("Your training schedule with trainer " + saved.getTrainer().getFullName()
                            + " has moved to " + newScheduleDays + " · " + slotDef.code() + " starting " + newStartDate + ".")
                    .link("/client/my-bookings")
                    .build());
        }
        if (saved.getTrainer() != null && saved.getTrainer().getUser() != null) {
            String clientName = saved.getUser() != null ? saved.getUser().getFullName() : "Client";
            notifications.save(Notification.builder()
                    .user(saved.getTrainer().getUser())
                    .type("BOOKING")
                    .severity("INFO")
                    .title("PT class #" + saved.getId() + " was rescheduled by reception")
                    .message(clientName + "'s class has moved to " + newScheduleDays + " · " + slotDef.code() + " starting " + newStartDate + ".")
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
        if (!b.getTrainer().getId().equals(trainer.getId())) throw forbidden("Bạn không có quyền cập nhật lịch của HLV khác");
        if (!"CONFIRMED".equalsIgnoreCase(b.getStatus())) throw badRequest("Chỉ hoàn thành được lịch đã xác nhận");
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
                    .message("Your session with trainer " + trainer.getFullName() + " is complete. You can rate the session now.")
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
        if (!start.isAfter(LocalDateTime.now())) throw badRequest("Khung giờ phải ở tương lai");
        if (Boolean.TRUE.equals(request.blocked())) {
            if (bookings.existsByTrainer_IdAndBookingDateTimeAndStatusIn(trainer.getId(), start, ACTIVE))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Không thể khóa giờ đã có lịch đặt");
            TrainerBlockedSlot slot = blockedSlots.findByTrainer_IdAndSlotStart(trainer.getId(), start)
                    .orElseGet(() -> TrainerBlockedSlot.builder().trainer(trainer).slotStart(start).build());
            slot.setReason(request.reason()); blockedSlots.save(slot);
            return "Đã khóa khung giờ " + start;
        }
        blockedSlots.findByTrainer_IdAndSlotStart(trainer.getId(), start).ifPresent(blockedSlots::delete);
        return "Đã mở khung giờ " + start;
    }

    private User currentUser(String email) {
        if (email == null || email.isBlank()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Bạn chưa đăng nhập");
        return users.findByLoginId(email).orElseThrow(() -> notFound("Không tìm thấy tài khoản"));
    }
    private Trainer currentTrainer(String email) {
        User u = currentUser(email);
        return trainers.findByUser_Id(u.getId())
                .orElseThrow(() -> forbidden("Tài khoản chưa được liên kết với hồ sơ HLV"));
    }
    private Booking booking(Long id) { return bookings.findByIdWithDetails(id).orElseThrow(() -> notFound("Không tìm thấy lịch đặt ID " + id)); }
    private void requireStaff(User u) {
        String role = u.getRole() == null ? "" : u.getRole().toUpperCase(Locale.ROOT);
        if (!(role.contains("ADMIN") || role.contains("STAFF") || role.contains("RECEPTIONIST"))) throw forbidden("Chỉ STAFF hoặc ADMIN mới có quyền thực hiện");
    }
    private ResponseStatusException notFound(String m) { return new ResponseStatusException(HttpStatus.NOT_FOUND, m); }
    private ResponseStatusException forbidden(String m) { return new ResponseStatusException(HttpStatus.FORBIDDEN, m); }
    private ResponseStatusException badRequest(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
}
