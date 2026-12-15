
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

    // Đặt khóa/lịch PT (luôn ở trạng thái PENDING chờ Lễ tân hoặc PT xác nhận)
    @Transactional
    public BookPtResponse createPtBooking(BookPtRequest request) {
        return createPtBooking(request, null);
    }

    @Transactional
    public BookPtResponse createPtBooking(
            BookPtRequest request,
            String currentUserEmail) {

        User user = resolveUser(request, currentUserEmail);

        // Khóa dòng Trainer trong transaction để tuần tự hóa kiểm tra maxClasses & trùng lịch
        Trainer trainer = trainerRepository.findByIdForUpdate(request.trainerId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy huấn luyện viên"));

        if (!Boolean.TRUE.equals(trainer.getIsActive())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Huấn luyện viên hiện không hoạt động");
        }

        // 1. Chuẩn hóa khung giờ cố định 90 phút & lịch học theo tuần
        PtScheduleSlots.SlotDef slotDef;
        if (request.timeSlot() != null && !request.timeSlot().isBlank()) {
            slotDef = PtScheduleSlots.findByCode(request.timeSlot());
            if (slotDef == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Khung giờ không hợp lệ. Vui lòng chọn 1 trong 6 khung giờ cố định (90 phút).");
            }
        } else if (request.bookingDateTime() != null) {
            slotDef = PtScheduleSlots.matchByStartTime(request.bookingDateTime().toLocalTime());
            if (slotDef == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Khung giờ không thuộc 6 khung giờ cố định 90 phút của phòng tập.");
            }
        } else {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vui lòng chọn khung giờ tập cố định");
        }

        LocalDate startDate = request.startDate() != null
                ? request.startDate()
                : (request.bookingDateTime() != null ? request.bookingDateTime().toLocalDate() : null);
        if (startDate == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn ngày bắt đầu khóa tập");
        }

        LocalDateTime exactSlot = startDate.atTime(slotDef.startTime());
        if (!exactSlot.isAfter(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thời gian bắt đầu khóa tập phải ở tương lai");
        }

        String scheduleDays = PtScheduleSlots.normalizeScheduleDays(request.scheduleDays());
        if (scheduleDays == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lịch học theo tuần không hợp lệ");
        }

        int durationWeeks = request.durationWeeks() != null ? request.durationWeeks() : 4;
        LocalDate endDate = startDate.plusWeeks(durationWeeks);

        // 2. Giới hạn số lớp tối đa mà PT được nhận
        int maxClasses = (trainer.getMaxClasses() != null && trainer.getMaxClasses() > 0)
                ? trainer.getMaxClasses()
                : 5;
        List<Booking> activeClasses = bookingRepository
                .findByTrainer_IdAndStatusInOrderByBookingDateTimeAsc(trainer.getId(), ACTIVE_STATUSES);

        if (activeClasses.size() >= maxClasses) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Huấn luyện viên " + trainer.getFullName() + " đã nhận đủ "
                            + maxClasses + "/" + maxClasses + " lớp. Vui lòng chọn huấn luyện viên khác.");
        }

        // 3. Kiểm tra trùng khung giờ cố định + lịch ngày trong tuần với các lớp hiện tại của PT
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
                            "Khung giờ " + slotDef.code() + " (" + scheduleDays + ") đã có lớp khác của HLV. Vui lòng chọn khung giờ hoặc lịch tuần khác.");
                }
            }
        }

        // 3b. Chặn học viên tự đặt trùng khung giờ + lịch tuần với lớp PT khác của chính mình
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
                            "Bạn đã có lịch tập khác vào khung giờ " + slotDef.code()
                                    + " (" + scheduleDays + "). Vui lòng chọn khung giờ hoặc lịch tuần khác.");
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
                    "Khung giờ này HLV đã khóa lịch. Vui lòng chọn giờ khác");
        }

        // Liên kết hợp đồng gói tập ACTIVE nếu hội viên có gói kèm PT này (không bắt buộc)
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
        // Luôn tạo ở trạng thái PENDING — bắt buộc qua xác nhận của Lễ tân hoặc PT
        booking.setStatus("PENDING");

        Booking saved = bookingRepository.save(booking);
        notifyApproversOnNewRequest(saved, user, trainer);
        return BookPtResponse.fromEntity(saved);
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

    // Học viên xem lịch của mình
    @Transactional(readOnly = true)
    public List<BookingResponse> getMyBookings(
            String currentUserEmail) {

        if (currentUserEmail == null || currentUserEmail.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Người dùng chưa đăng nhập");
        }

        User user = userRepository.findByLoginId(currentUserEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy thông tin người dùng"));

        List<Booking> bookings =
                bookingRepository.findByUserIdWithDetails(user.getId());

        return bookings.stream()
                .map(BookingResponse::fromEntity)
                .toList();
    }

    // Hủy lịch hẹn
    @Transactional
    public BookingResponse cancelBooking(
            Long bookingId,
            String currentUserEmail) {

        if (currentUserEmail == null || currentUserEmail.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Người dùng chưa đăng nhập");
        }

        Booking booking = bookingRepository.findByIdWithDetails(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy lịch đặt với ID: " + bookingId));

        User authUser = userRepository.findByLoginId(currentUserEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy thông tin người dùng"));

        boolean isOwner = booking.getUser() != null
                && booking.getUser().getId().equals(authUser.getId());

        boolean isStaff = authUser.getRole() != null &&
                (authUser.getRole().toUpperCase(Locale.ROOT).contains("ADMIN")
                || authUser.getRole().toUpperCase(Locale.ROOT).contains("STAFF"));

        if (!isOwner && !isStaff) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Bạn không có quyền hủy lịch hẹn này");
        }

        if ("CANCELLED".equalsIgnoreCase(booking.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Lịch hẹn này đã được hủy trước đó");
        }

        if ("REJECTED".equalsIgnoreCase(booking.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Yêu cầu này đã bị từ chối trước đó");
        }

        if ("COMPLETED".equalsIgnoreCase(booking.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Không thể hủy lịch hẹn đã hoàn thành");
        }

        String previousStatus = booking.getStatus() != null ? booking.getStatus().toUpperCase(Locale.ROOT) : "";

        // Cho phép học viên rút yêu cầu PENDING bất cứ lúc nào; chỉ giới hạn hủy trước giờ với lịch đã CONFIRMED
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
                        "Chỉ được hủy lịch hẹn đã xác nhận trước giờ tập tối thiểu " + limitHours + " giờ");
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

    // Admin xem và lọc toàn bộ lịch đặt PT
    @Transactional(readOnly = true)
    public List<BookingResponse> getAdminBookings(
            String status,
            Long trainerId,
            Long userId,
            LocalDate date,
            String currentUserEmail) {

        if (currentUserEmail == null || currentUserEmail.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Người dùng chưa đăng nhập");
        }

        User authUser = userRepository.findByLoginId(currentUserEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy thông tin người dùng"));

        boolean isStaff = authUser.getRole() != null &&
                (authUser.getRole().toUpperCase(Locale.ROOT).contains("ADMIN")
                || authUser.getRole().toUpperCase(Locale.ROOT).contains("STAFF"));

        if (!isStaff) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Chỉ Admin hoặc Staff mới có quyền truy cập");
        }

        String filterStatus = (status != null && !status.isBlank())
                ? status.trim()
                : null;

        List<Booking> bookings =
                bookingRepository.findAllByOrderByBookingDateTimeDesc();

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

    // Xác định người đặt lịch
    private User resolveUser(
            BookPtRequest request,
            String currentUserEmail) {

        if (currentUserEmail == null || currentUserEmail.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Người dùng chưa đăng nhập");
        }

        User authUser = userRepository.findByLoginId(currentUserEmail)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy thông tin người dùng"));

        if (request.userId() != null) {
            User requestedUser = userRepository.findById(request.userId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND,
                            "Không tìm thấy người dùng có ID: "
                                    + request.userId()));

            boolean isStaff = authUser.getRole() != null &&
                    (authUser.getRole().toUpperCase(Locale.ROOT).contains("ADMIN")
                    || authUser.getRole().toUpperCase(Locale.ROOT).contains("STAFF"));

            if (!isStaff && !authUser.getId().equals(requestedUser.getId())) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Bạn chỉ có thể đặt lịch cho chính mình");
            }

            return requestedUser;
        }

        return authUser;
    }
}
