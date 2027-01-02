package com.fitness.service.booking;

import com.fitness.dto.booking.BookPtRequest;
import com.fitness.dto.booking.BookPtResponse;
import com.fitness.dto.booking.BookingResponse;
import com.fitness.model.Booking;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.Notification;
import com.fitness.model.PackageEnrollment;
import com.fitness.model.SystemSetting;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.BookingRepository;
import com.fitness.repository.NotificationRepository;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.SystemSettingRepository;
import com.fitness.repository.TrainerBlockedSlotRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import com.fitness.service.util.PtScheduleSlots;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Locale;

@Service
public class BookingService {

    private static final List<String> ACTIVE_STATUSES =
            List.of("PENDING", "CONFIRMED");

    private final BookingRepository bookingRepository;
    private final TrainerRepository trainerRepository;
    private final UserRepository userRepository;
    private final TrainerBlockedSlotRepository trainerBlockedSlotRepository;
    private final SystemSettingRepository systemSettingRepository;
    private final NotificationRepository notificationRepository;
    private final PackageEnrollmentRepository packageEnrollmentRepository;

    public BookingService(
            BookingRepository bookingRepository,
            TrainerRepository trainerRepository,
            UserRepository userRepository,
            TrainerBlockedSlotRepository trainerBlockedSlotRepository,
            SystemSettingRepository systemSettingRepository,
            NotificationRepository notificationRepository,
            PackageEnrollmentRepository packageEnrollmentRepository) {
                
        this.bookingRepository = bookingRepository;
        this.trainerRepository = trainerRepository;
        this.userRepository = userRepository;
        this.trainerBlockedSlotRepository = trainerBlockedSlotRepository;
        this.systemSettingRepository = systemSettingRepository;
        this.notificationRepository = notificationRepository;
        this.packageEnrollmentRepository = packageEnrollmentRepository;
    }

    // Book a PT course/schedule (always created in PENDING status awaiting Receptionist or PT confirmation)
    @Transactional
    public BookPtResponse createPtBooking(BookPtRequest request) {
        return createPtBooking(request, null);
    }

    @Transactional
    public BookPtResponse createPtBooking(
            BookPtRequest request,
            String currentUserEmail) {

        User user = resolveUser(request, currentUserEmail);

        // Always create in PENDING status — requires confirmation from Receptionist or PT
        Booking saved = createCourse(request, user, null);
        notifyApproversOnNewRequest(saved, user, saved.getTrainer());
        return BookPtResponse.fromEntity(saved);
    }

    // Receptionist/Admin books a PT course on behalf of a client: CONFIRMED immediately, no approval step
    @Transactional
    public BookingResponse createConfirmedBookingByStaff(
            BookPtRequest request,
            String currentUserEmail) {

        User staff = requireStaff(currentUserEmail);

        if (request.userId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please select a client");
        }
        User client = userRepository.findById(request.userId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found with ID: " + request.userId()));
        if (!isClient(client)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "PT bookings can only be created for client accounts");
        }
        if ("LOCKED".equalsIgnoreCase(client.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This client account is locked");
        }

        Booking saved = createCourse(request, client, staff);
        notifyOnStaffCreatedBooking(saved);
        return BookingResponse.fromEntity(saved);
    }

    /**
     * Validate and save a PT course.
     *
     * @param approver staff member creating the booking (saved as CONFIRMED), or null when the
     *                 client books for themselves (saved as PENDING)
     */
    private Booking createCourse(BookPtRequest request, User user, User approver) {
        // Lock Trainer row in transaction to serialize maxClasses & schedule overlap checks
        Trainer trainer = trainerRepository.findByIdForUpdate(request.trainerId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Trainer not found"));

        if (!Boolean.TRUE.equals(trainer.getIsActive())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Trainer is currently inactive");
        }

        // 1. Normalize fixed 90-minute time slot & weekly schedule
        PtScheduleSlots.SlotDef slotDef;
        if (request.timeSlot() != null && !request.timeSlot().isBlank()) {
            slotDef = PtScheduleSlots.findByCode(request.timeSlot());
            if (slotDef == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid time slot. Please select 1 of the 6 fixed time slots (90 minutes).");
            }
        } else if (request.bookingDateTime() != null) {
            slotDef = PtScheduleSlots.matchByStartTime(request.bookingDateTime().toLocalTime());
            if (slotDef == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Time slot does not belong to the gym's 6 fixed 90-minute time slots.");
            }
        } else {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please select a fixed workout time slot");
        }

        LocalDate startDate = request.startDate() != null
                ? request.startDate()
                : (request.bookingDateTime() != null ? request.bookingDateTime().toLocalDate() : null);
        if (startDate == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please select a start date for the training course");
        }

        LocalDateTime exactSlot = startDate.atTime(slotDef.startTime());
        if (!exactSlot.isAfter(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Course start time must be in the future");
        }

        String scheduleDays = PtScheduleSlots.normalizeScheduleDays(request.scheduleDays());
        if (scheduleDays == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid weekly schedule");
        }

        int durationWeeks = request.durationWeeks() != null ? request.durationWeeks() : 4;
        LocalDate endDate = startDate.plusWeeks(durationWeeks);

        // 2. Limit maximum number of classes a PT can accept
        int maxClasses = (trainer.getMaxClasses() != null && trainer.getMaxClasses() > 0)
                ? trainer.getMaxClasses()
                : 5;
        List<Booking> activeClasses = bookingRepository
                .findByTrainer_IdAndStatusInOrderByBookingDateTimeAsc(trainer.getId(), ACTIVE_STATUSES);

        if (activeClasses.size() >= maxClasses) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Trainer " + trainer.getFullName() + " has reached the maximum of "
                            + maxClasses + "/" + maxClasses + " classes. Please choose another trainer.");
        }

        // 3. Check for fixed time slot + weekly days overlap with the PT's current classes
        for (Booking existing : activeClasses) {
            String existingSlot = existing.getTimeSlot();
            if (existingSlot == null && existing.getBookingDateTime() != null) {
                var matched = PtScheduleSlots.matchByStartTime(existing.getBookingDateTime().toLocalTime());
                existingSlot = matched != null ? matched.code() : null;
            }
            if (slotDef.code().equals(existingSlot)) {
                String existingDays = existing.getScheduleDays() != null ? existing.getScheduleDays() : "DAILY";
                boolean dateOverlaps = existing.getEndDate() == null || !existing.getEndDate().isBefore(startDate);
                if (dateOverlaps && PtScheduleSlots.daysOverlap(scheduleDays, existingDays)) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Time slot " + slotDef.code() + " (" + scheduleDays + ") already has another class with this trainer. Please choose a different time slot or weekly schedule.");
                }
            }
        }

        // 3b. Prevent member from self-booking an overlapping time slot + weekly schedule with their own other PT class
        List<Booking> clientActiveClasses = bookingRepository
                .findByUser_IdAndStatusInOrderByBookingDateTimeDesc(user.getId(), ACTIVE_STATUSES);
        for (Booking existing : clientActiveClasses) {
            String existingSlot = existing.getTimeSlot();
            if (existingSlot == null && existing.getBookingDateTime() != null) {
                var matched = PtScheduleSlots.matchByStartTime(existing.getBookingDateTime().toLocalTime());
                existingSlot = matched != null ? matched.code() : null;
            }
            if (slotDef.code().equals(existingSlot)) {
                String existingDays = existing.getScheduleDays() != null ? existing.getScheduleDays() : "DAILY";
                boolean dateOverlaps = existing.getEndDate() == null || !existing.getEndDate().isBefore(startDate);
                if (dateOverlaps && PtScheduleSlots.daysOverlap(scheduleDays, existingDays)) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            (approver != null ? "This client already has" : "You already have")
                                    + " another workout scheduled at time slot " + slotDef.code()
                                    + " (" + scheduleDays + "). Please choose a different time slot or weekly schedule.");
                }
            }
        }

        LocalDateTime hourSlot = exactSlot.withMinute(0).withSecond(0).withNano(0);
        boolean slotBlocked = trainerBlockedSlotRepository.findByTrainer_IdAndSlotStart(trainer.getId(), exactSlot).isPresent()
                || (!exactSlot.equals(hourSlot)
                    && trainerBlockedSlotRepository.findByTrainer_IdAndSlotStart(trainer.getId(), hourSlot).isPresent());
        if (slotBlocked) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "The trainer has blocked this time slot. Please choose another time");
        }

        // Link ACTIVE package enrollment if the member has a package with this PT (optional)
        PackageEnrollment linkedEnrollment = packageEnrollmentRepository
                .findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                .filter(e -> e.getEndDate() == null || !e.getEndDate().isBefore(LocalDate.now()))
                .filter(e -> e.getTrainer() == null || e.getTrainer().getId().equals(trainer.getId()))
                .findFirst()
                .orElse(null);

        Booking booking = new Booking();
        booking.setUser(user);
        booking.setTrainer(trainer);
        booking.setBookingDateTime(exactSlot);
        booking.setTimeSlot(slotDef.code());
        booking.setScheduleDays(scheduleDays);
        booking.setDurationWeeks(durationWeeks);
        booking.setEndDate(endDate);
        booking.setEnrollment(linkedEnrollment);
        booking.setNote(request.note());
        booking.setStatus(approver != null ? "CONFIRMED" : "PENDING");
        booking.setApprovedBy(approver);

        return bookingRepository.save(booking);
    }

    private void notifyOnStaffCreatedBooking(Booking booking) {
        User client = booking.getUser();
        Trainer trainer = booking.getTrainer();
        String schedule = booking.getScheduleDays() + " · " + booking.getTimeSlot()
                + ", starting " + booking.getBookingDateTime().toLocalDate();

        notificationRepository.save(Notification.builder()
                .user(client)
                .type("BOOKING")
                .severity("INFO")
                .title("PT schedule confirmed")
                .message("Reception booked a " + booking.getDurationWeeks() + "-week course for you with trainer "
                        + trainer.getFullName() + " (" + schedule + ").")
                .link("/client/my-bookings")
                .build());
        if (trainer.getUser() != null) {
            notificationRepository.save(Notification.builder()
                    .user(trainer.getUser())
                    .type("BOOKING")
                    .severity("INFO")
                    .title("New PT class #" + booking.getId() + " booked by reception")
                    .message("Client " + client.getFullName() + " has a confirmed " + booking.getDurationWeeks()
                            + "-week course with you (" + schedule + ").")
                    .link("/trainer/sessions")
                    .build());
        }
    }

    private void notifyApproversOnNewRequest(Booking booking, User client, Trainer trainer) {
        String title = "New PT booking request (#" + booking.getId() + ")";


        String message = "Client " + client.getFullName() + " requested a "
                + booking.getDurationWeeks() + "-week course (" + booking.getScheduleDays() + " · " + booking.getTimeSlot()
                + ") with trainer " + trainer.getFullName() + ". Awaiting confirmation.";

        if (trainer.getUser() != null) {
            notificationRepository.save(Notification.builder()
                    .user(trainer.getUser())
                    .type("BOOKING")
                    .severity("INFO")
                    .title(title)
                    .message(message)
                    .link("/trainer/sessions")
                    .build());
        }
        for (User staff : userRepository.findByRoleIn(List.of("ROLE_STAFF", "STAFF", "ROLE_ADMIN", "ADMIN"))) {
            notificationRepository.save(Notification.builder()
                    .user(staff)
                    .type("BOOKING")
                    .severity("INFO")
                    .title(title)
                    .message(message)
                    .link("/staff/bookings")
                    .build());
        }
    }

    // Member views their own schedule
    @Transactional(readOnly = true)
    public List<BookingResponse> getMyBookings(
            String currentUserEmail) {

        if (currentUserEmail == null || currentUserEmail.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "User is not logged in");
        }

        User user = userRepository.findByLoginId(currentUserEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User information not found"));

        List<Booking> bookings =
                bookingRepository.findByUserIdWithDetails(user.getId());

        return bookings.stream()
                .map(BookingResponse::fromEntity)
                .toList();
    }

    // Cancel booking
    @Transactional
    public BookingResponse cancelBooking(
            Long bookingId,
            String currentUserEmail) {

        if (currentUserEmail == null || currentUserEmail.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "User is not logged in");
        }

        Booking booking = bookingRepository.findByIdWithDetails(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Booking not found with ID: " + bookingId));

        User authUser = userRepository.findByLoginId(currentUserEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User information not found"));

        boolean isOwner = booking.getUser() != null
                && booking.getUser().getId().equals(authUser.getId());

        boolean isStaff = authUser.getRole() != null &&
                (authUser.getRole().toUpperCase(Locale.ROOT).contains("ADMIN")
                || authUser.getRole().toUpperCase(Locale.ROOT).contains("STAFF"));

        if (!isOwner && !isStaff) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You do not have permission to cancel this booking");
        }

        if ("CANCELLED".equalsIgnoreCase(booking.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This booking has already been cancelled");
        }

        if ("REJECTED".equalsIgnoreCase(booking.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This request has already been rejected");
        }

        if ("COMPLETED".equalsIgnoreCase(booking.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot cancel a completed booking");
        }

        String previousStatus = booking.getStatus() != null ? booking.getStatus().toUpperCase(Locale.ROOT) : "";

        // Allow members to withdraw PENDING requests at any time; only enforce advance cancellation limit for CONFIRMED bookings
        if (!isStaff && "CONFIRMED".equals(previousStatus) && booking.getBookingDateTime() != null) {
            int limitHours = systemSettingRepository.findBySettingKey("cancel_hours_limit")
                    .map(SystemSetting::getSettingValue)
                    .map(v -> {
                        try {
                            return Integer.parseInt(v.trim());
                        } catch (NumberFormatException ex) {
                            return 4;
                        }
                    })
                    .orElse(4);
            if (limitHours > 0 && booking.getBookingDateTime().isBefore(LocalDateTime.now().plusHours(limitHours))) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Confirmed bookings can only be cancelled at least " + limitHours + " hours before the session");
            }
        }

        booking.setStatus("CANCELLED");

        Booking saved = bookingRepository.save(booking);
        if ("CONFIRMED".equals(previousStatus)
                && saved.getTrainer() != null
                && saved.getTrainer().getUser() != null) {

       String clientName = saved.getUser() != null ? saved.getUser().getFullName() : "Client";

            String slotInfo = saved.getTimeSlot() != null ? " (" + saved.getTimeSlot() + ")" : "";
            notificationRepository.save(Notification.builder()
                    .user(saved.getTrainer().getUser())
                    .type("BOOKING")
                    .severity("WARNING")

                    .title("Client cancelled PT class #" + saved.getId())
                    .message(clientName + " cancelled training schedule #" + saved.getId() + slotInfo + ".")
                    .link("/trainer/sessions")
                    .build());
        }
        return BookingResponse.fromEntity(saved);
    }

    /**
     * Admin/Staff view and filter PT bookings.
     *
     * @param month month of the booking start date, or null for no month filter
     */
    @Transactional(readOnly = true)
    public List<BookingResponse> getAdminBookings(
            String status,
            Long trainerId,
            Long userId,
            LocalDate date,
            YearMonth month,
            String currentUserEmail) {

        requireStaff(currentUserEmail);

        String filterStatus = (status != null && !status.isBlank())
                ? status.trim()
                : null;

        List<Booking> bookings = month == null
                ? bookingRepository.findAllByOrderByBookingDateTimeDesc()
                : bookingRepository
                        .findByBookingDateTimeGreaterThanEqualAndBookingDateTimeLessThanOrderByBookingDateTimeDesc(
                                month.atDay(1).atStartOfDay(),
                                month.plusMonths(1).atDay(1).atStartOfDay());

        return bookings.stream()

                .filter(b -> filterStatus == null ||
                        (b.getStatus() != null &&
                         b.getStatus().equalsIgnoreCase(filterStatus)))

                .filter(b -> trainerId == null ||
                        (b.getTrainer() != null &&
                         trainerId.equals(b.getTrainer().getId())))

                .filter(b -> userId == null ||
                        (b.getUser() != null &&
                         userId.equals(b.getUser().getId())))

                .filter(b -> date == null ||
                        (b.getBookingDateTime() != null &&
                         b.getBookingDateTime().toLocalDate().equals(date)))

                .map(BookingResponse::fromEntity)
                .toList();
    }

    private User requireStaff(String currentUserEmail) {
        if (currentUserEmail == null || currentUserEmail.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "User is not logged in");
        }

        User authUser = userRepository.findByLoginId(currentUserEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User information not found"));

        boolean isStaff = authUser.getRole() != null &&
                (authUser.getRole().toUpperCase(Locale.ROOT).contains("ADMIN")
                || authUser.getRole().toUpperCase(Locale.ROOT).contains("STAFF"));

        if (!isStaff) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only Admin or Staff have access");
        }
        return authUser;
    }

    // Same rule as UserRepository.searchMembers: a missing role means CLIENT
    private static boolean isClient(User user) {
        String role = user.getRole();
        return role == null || "ROLE_CLIENT".equalsIgnoreCase(role) || "CLIENT".equalsIgnoreCase(role);
    }

    // Resolve the user making the booking
    private User resolveUser(
            BookPtRequest request,
            String currentUserEmail) {

        if (currentUserEmail == null || currentUserEmail.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "User is not logged in");
        }

        User authUser = userRepository.findByLoginId(currentUserEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User information not found"));

        if (request.userId() != null) {
            User requestedUser = userRepository.findById(request.userId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "User not found with ID: "
                                    + request.userId()));

            boolean isStaff = authUser.getRole() != null &&
                    (authUser.getRole().toUpperCase(Locale.ROOT).contains("ADMIN")
                    || authUser.getRole().toUpperCase(Locale.ROOT).contains("STAFF"));

            if (!isStaff && !authUser.getId().equals(requestedUser.getId())) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You can only book sessions for yourself");
            }

            return requestedUser;
        }

        return authUser;
    }
}