package com.fitness.service.booking;

import com.fitness.dto.booking.BookingResponse;
import com.fitness.dto.booking.TrainerRequest;
import com.fitness.dto.booking.TrainerResponse;
import com.fitness.dto.booking.TrainerScheduleResponse;
import com.fitness.model.Booking;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.BookingRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.TrainerBlockedSlotRepository;
import com.fitness.repository.UserRepository;
import com.fitness.service.util.PtScheduleSlots;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class TrainerService {

    private static final List<String> ACTIVE_CLASS_STATUSES = List.of("PENDING", "CONFIRMED");

    private final TrainerRepository trainerRepository;
    private final BookingRepository bookingRepository;
    private final TrainerBlockedSlotRepository blockedSlotRepository;
    private final UserRepository userRepository;

    public TrainerService(TrainerRepository trainerRepository, BookingRepository bookingRepository,
                          TrainerBlockedSlotRepository blockedSlotRepository, UserRepository userRepository) {
        this.trainerRepository = trainerRepository;
        this.bookingRepository = bookingRepository;
        this.blockedSlotRepository = blockedSlotRepository;
        this.userRepository = userRepository;
    }

    private Map<Long, Long> activeClassCountMap() {
        return bookingRepository.findByStatusIn(ACTIVE_CLASS_STATUSES).stream()
                .filter(b -> b.getTrainer() != null)
                .collect(Collectors.groupingBy(b -> b.getTrainer().getId(), Collectors.counting()));
    }

    // Lấy danh sách PT, chỉ lấy PT đang hoạt động
    @Transactional(readOnly = true)
    public List<TrainerResponse> getAllTrainers(String specialty) {
        List<Trainer> trainers;

        if (specialty != null && !specialty.trim().isEmpty()) {
            trainers = trainerRepository
                    .findBySpecialtyContainingIgnoreCaseAndIsActiveTrue(
                            specialty.trim()
                    );
        } else {
            trainers = trainerRepository.findByIsActiveTrue();
        }

        Map<Long, Long> activeMap = activeClassCountMap();
        return trainers.stream()
                .map(t -> TrainerResponse.fromEntity(t, activeMap.getOrDefault(t.getId(), 0L)))
                .toList();
    }

    // Lấy toàn bộ PT đang hoạt động
    @Transactional(readOnly = true)
    public List<TrainerResponse> getAllTrainers() {
        return getAllTrainers(null);
    }

    // Lấy chi tiết PT theo ID
    @Transactional(readOnly = true)
    public TrainerResponse getTrainerById(Long id) {
        long active = bookingRepository.countByTrainer_IdAndStatusIn(id, ACTIVE_CLASS_STATUSES);
        return trainerRepository.findById(id)
                .map(t -> TrainerResponse.fromEntity(t, active))
                .orElse(null);
    }

    // Lấy lịch lớp cố định & khung giờ còn trống của PT (API công khai)
    @Transactional(readOnly = true)
    public TrainerScheduleResponse getTrainerSchedule(Long trainerId, LocalDate date) {
        return buildTrainerSchedule(trainerId, date, false);
    }

    // Lấy lịch lớp đầy đủ cho chính PT (thấy rõ tên học viên, lịch tuần, ghi chú)
    @Transactional(readOnly = true)
    public TrainerScheduleResponse getTrainerScheduleForOwner(String loginId, LocalDate date) {
        User user = userRepository.findByLoginId(loginId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản người dùng"));
        Trainer trainer = trainerRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản chưa được liên kết với hồ sơ HLV"));
        return buildTrainerSchedule(trainer.getId(), date, true);
    }

    private TrainerScheduleResponse buildTrainerSchedule(Long trainerId, LocalDate date, boolean includeClientDetails) {
        Trainer trainer = trainerRepository.findById(trainerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy huấn luyện viên có ID: " + trainerId));

        LocalDate targetDate = (date != null) ? date : LocalDate.now();
        List<Booking> activeBookings = bookingRepository
                .findByTrainer_IdAndStatusInOrderByBookingDateTimeAsc(trainerId, ACTIVE_CLASS_STATUSES);

        int maxClasses = (trainer.getMaxClasses() != null && trainer.getMaxClasses() > 0) ? trainer.getMaxClasses() : 5;
        long activeClasses = activeBookings.size();
        long remainingClasses = Math.max(0L, maxClasses - activeClasses);

        Set<LocalTime> blockedHours = blockedSlotRepository
                .findByTrainer_IdOrderBySlotStartAsc(trainerId).stream()
                .filter(slot -> slot.getSlotStart().toLocalDate().equals(targetDate))
                .map(slot -> slot.getSlotStart().toLocalTime().withMinute(0).withSecond(0).withNano(0))
                .collect(Collectors.toSet());

        List<TrainerScheduleResponse.ScheduleSlot> slots = PtScheduleSlots.STANDARD_SLOTS.stream()
                .map(slotDef -> {
                    Set<String> occupiedDays = new LinkedHashSet<>();
                    for (Booking b : activeBookings) {
                        String bSlot = b.getTimeSlot();
                        if (bSlot == null && b.getBookingDateTime() != null) {
                            var matched = PtScheduleSlots.matchByStartTime(b.getBookingDateTime().toLocalTime());
                            bSlot = matched != null ? matched.code() : null;
                        }
                        if (slotDef.code().equals(bSlot)) {
                            String days = (b.getScheduleDays() != null && !b.getScheduleDays().isBlank())
                                    ? b.getScheduleDays()
                                    : "DAILY";
                            occupiedDays.addAll(PtScheduleSlots.expandDays(days));
                        }
                    }

                    boolean isBlocked = blockedHours.contains(slotDef.startTime().withMinute(0))
                            || blockedHours.contains(slotDef.startTime());
                    boolean allDaysOccupied = occupiedDays.containsAll(PtScheduleSlots.VALID_DAYS);
                    boolean fullCapacity = remainingClasses <= 0;

                    String status;
                    boolean available;
                    if (isBlocked) {
                        status = "BLOCKED";
                        available = false;
                    } else if (allDaysOccupied) {
                        status = "BOOKED";
                        available = false;
                    } else if (!occupiedDays.isEmpty()) {
                        status = "PARTIAL";
                        available = !fullCapacity;
                    } else {
                        status = fullCapacity ? "FULL" : "AVAILABLE";
                        available = !fullCapacity;
                    }

                    return new TrainerScheduleResponse.ScheduleSlot(
                            slotDef.code(),
                            slotDef.startTime(),
                            slotDef.endTime(),
                            available,
                            status,
                            List.copyOf(occupiedDays)
                    );
                })
                .toList();

        List<BookingResponse> busyBookings = activeBookings.stream()
                .map(includeClientDetails ? BookingResponse::fromEntity : BookingResponse::fromEntityPublic)
                .toList();

        return new TrainerScheduleResponse(
                trainer.getId(),
                trainer.getFullName(),
                targetDate,
                maxClasses,
                activeClasses,
                remainingClasses,
                slots,
                busyBookings
        );
    }

    // =========================================================================
    // CÁC NGHIỆP VỤ QUẢN TRỊ DÀNH CHO ADMIN 
    // =========================================================================

    // 1. Admin: Xem danh sách HLV có tìm kiếm theo tên/chuyên môn và lọc isActive
    @Transactional(readOnly = true)
    public List<TrainerResponse> getAllTrainersForAdmin(String keyword, Boolean isActive) {
        String kw = (keyword != null && !keyword.isBlank()) ? keyword.trim() : null;
        Map<Long, Long> activeMap = activeClassCountMap();
        return trainerRepository.searchTrainersForAdmin(kw, isActive)
                .stream()
                .map(t -> TrainerResponse.fromEntityAdmin(t, activeMap.getOrDefault(t.getId(), 0L)))
                .toList();
    }

    // Admin: Xem chi tiết 1 HLV (kèm tài khoản liên kết)
    @Transactional(readOnly = true)
    public TrainerResponse getTrainerByIdForAdmin(Long id) {
        long active = bookingRepository.countByTrainer_IdAndStatusIn(id, ACTIVE_CLASS_STATUSES);
        return trainerRepository.findById(id)
                .map(t -> TrainerResponse.fromEntityAdmin(t, active))
                .orElse(null);
    }

    // 2. Admin: Thêm mới HLV
    @Transactional
    public TrainerResponse createTrainer(TrainerRequest request) {
        Trainer trainer = new Trainer();
        trainer.setFullName(request.fullName().trim());
        trainer.setSpecialty(request.specialty().trim());
        trainer.setExperienceYears(request.experienceYears());
        trainer.setBio(request.bio());
        trainer.setAvatarUrl(request.avatarUrl());
        trainer.setRating(request.rating() != null ? request.rating() : 5.0);
        trainer.setIsActive(request.isActive() != null ? request.isActive() : true);
        trainer.setMaxClasses(request.maxClasses() != null ? request.maxClasses() : 5);
        trainer.setUser(resolveLinkedUser(request.userId(), null));

        Trainer saved = trainerRepository.save(trainer);
        return TrainerResponse.fromEntityAdmin(saved, 0L);
    }

    // 3. Admin: Cập nhật thông tin chuyên môn, số năm kinh nghiệm, bio
    @Transactional
    public TrainerResponse updateTrainer(Long id, TrainerRequest request) {
        Trainer trainer = trainerRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, 
                        "Không tìm thấy Huấn luyện viên có ID: " + id));

        trainer.setFullName(request.fullName().trim());
        trainer.setSpecialty(request.specialty().trim());
        trainer.setExperienceYears(request.experienceYears());
        trainer.setBio(request.bio());
        trainer.setAvatarUrl(request.avatarUrl());
        if (request.rating() != null) {
            trainer.setRating(request.rating());
        }
        if (request.isActive() != null) {
            trainer.setIsActive(request.isActive());
        }
        if (request.maxClasses() != null) {
            trainer.setMaxClasses(request.maxClasses());
        }
        trainer.setUser(resolveLinkedUser(request.userId(), trainer.getId()));

        Trainer updated = trainerRepository.save(trainer);
        long active = bookingRepository.countByTrainer_IdAndStatusIn(id, ACTIVE_CLASS_STATUSES);
        return TrainerResponse.fromEntityAdmin(updated, active);
    }

    private User resolveLinkedUser(Long userId, Long currentTrainerId) {
        if (userId == null) {
            return null;
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy tài khoản với ID: " + userId));
        String role = user.getRole() == null ? "" : user.getRole().trim().toUpperCase(Locale.ROOT);
        if (role.contains("ADMIN") || role.contains("STAFF")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Không thể liên kết tài khoản Admin/Lễ tân làm hồ sơ HLV");
        }
        trainerRepository.findByUser_Id(userId).ifPresent(existing -> {
            if (!existing.getId().equals(currentTrainerId)) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Tài khoản này đã được liên kết với hồ sơ HLV khác");
            }
        });
        if (role.isEmpty() || "CLIENT".equals(role) || "ROLE_CLIENT".equals(role)) {
            user.setRole("ROLE_TRAINER");
            userRepository.save(user);
        }
        return user;
    }

    // 4. Admin: Kích hoạt hoặc Vô hiệu hóa PT (Bật / Tắt hoạt động)
    @Transactional
    public TrainerResponse updateTrainerStatus(Long id, Boolean isActive) {
        Trainer trainer = trainerRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, 
                        "Không tìm thấy Huấn luyện viên có ID: " + id));

        trainer.setIsActive(isActive);
        Trainer updated = trainerRepository.save(trainer);
        return TrainerResponse.fromEntityAdmin(updated);
    }
}
