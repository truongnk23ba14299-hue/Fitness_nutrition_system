package com.fitness.service.trainer;

import com.fitness.dto.workout.BodyRecordResponse;
import com.fitness.dto.trainer.TrainerClientDetailResponse;
import com.fitness.dto.trainer.TrainerClientResponse;
import com.fitness.model.BodyRecord;
import com.fitness.model.Booking;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.PackageEnrollment;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.BodyRecordRepository;
import com.fitness.repository.BookingRepository;
import com.fitness.repository.TrainerClientRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import com.fitness.service.booking.TrainerRelationshipService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class TrainerClientService {

    private final TrainerRepository trainerRepository;
    private final UserRepository userRepository;
    private final TrainerClientRepository trainerClientRepository;
    private final BodyRecordRepository bodyRecordRepository;
    private final BookingRepository bookingRepository;
    private final TrainerRelationshipService trainerRelationshipService;

    // 1. GET /api/trainer/clients: List of clients currently enrolled in a PT package or with confirmed PT bookings
    @Transactional(readOnly = true)
    public List<TrainerClientResponse> getMyClients(String email) {
        Trainer trainer = currentTrainer(email);

        List<PackageEnrollment> enrollments =
                trainerClientRepository.findByTrainer_IdOrderByCreatedAtDesc(trainer.getId());

        // Show only 1 row per client from workout packages: retrieve the latest ACTIVE enrollment
        Map<Long, PackageEnrollment> latestActiveByUser = new LinkedHashMap<>();
        for (PackageEnrollment enrollment : enrollments) {
            if (enrollment.getStatus() != EnrollmentStatus.ACTIVE || enrollment.getUser() == null) {
                continue;
            }
            latestActiveByUser.putIfAbsent(enrollment.getUser().getId(), enrollment);
        }

        // Include clients who have booked PT sessions with this trainer (CONFIRMED / COMPLETED)
        List<Booking> managedBookings = bookingRepository.findByTrainer_IdAndStatusInOrderByBookingDateTimeDesc(
                trainer.getId(), TrainerRelationshipService.MANAGED_BOOKING_STATUSES);

        Map<Long, Booking> preferredBookingByUser = new LinkedHashMap<>();
        Set<Long> confirmedBookingUserIds = new LinkedHashSet<>();
        for (Booking b : managedBookings) {
            if (b.getUser() == null) continue;
            if ("CONFIRMED".equalsIgnoreCase(b.getStatus())) {
                confirmedBookingUserIds.add(b.getUser().getId());
                preferredBookingByUser.putIfAbsent(b.getUser().getId(), b);
            }
        }
        for (Booking b : managedBookings) {
            if (b.getUser() == null) continue;
            preferredBookingByUser.putIfAbsent(b.getUser().getId(), b);
        }

        Set<Long> orderedUserIds = new LinkedHashSet<>();
        orderedUserIds.addAll(confirmedBookingUserIds);
        orderedUserIds.addAll(latestActiveByUser.keySet());
        orderedUserIds.addAll(preferredBookingByUser.keySet());

        if (orderedUserIds.isEmpty()) {
            return List.of();
        }

        // Fetch the latest InBody record for all clients in a single query
        Map<Long, BodyRecord> latestRecordByUser = new LinkedHashMap<>();
        bodyRecordRepository
                .findByUser_IdInOrderByRecordDateDescIdDesc(orderedUserIds)
                .forEach(record -> latestRecordByUser.putIfAbsent(record.getUser().getId(), record));

        return orderedUserIds.stream()
                .map(userId -> {
                    BodyRecord latestRecord = latestRecordByUser.get(userId);
                    PackageEnrollment enrollment = latestActiveByUser.get(userId);
                    if (enrollment != null) {
                        return toSummary(enrollment, latestRecord);
                    }
                    return toSummaryFromBooking(preferredBookingByUser.get(userId), latestRecord);
                })
                .toList();
    }

    // 2. GET /api/trainer/clients/{userId}: Physical condition & medical history details of a private training client
    @Transactional(readOnly = true)
    public TrainerClientDetailResponse getClientDetail(Long userId, String email) {
        Trainer trainer = currentTrainer(email);

        // Strictly block: Trainers can only view profiles of clients under their own management (via workout package or approved PT booking)
        if (!trainerRelationshipService.isManagedClient(trainer.getId(), userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This client is not under your management!");
        }

        User client = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Client not found with ID: " + userId));

        List<PackageEnrollment> enrollments = trainerClientRepository
                .findByTrainer_IdAndUser_IdOrderByCreatedAtDesc(trainer.getId(), userId);

        List<BodyRecordResponse> bodyRecords = bodyRecordRepository
                .findByUser_IdOrderByRecordDateDescIdDesc(userId)
                .stream()
                .map(BodyRecordResponse::fromEntity)
                .toList();

        return new TrainerClientDetailResponse(
                client.getId(),
                client.getFullName(),
                client.getEmail(),
                client.getPhone(),
                client.getAvatarUrl(),
                client.getGender(),
                client.getDateOfBirth(),
                client.getHeightCm(),
                client.getWeightKg(),
                client.getMedicalNote(),
                client.getStatus(),
                client.getCreatedAt(),
                enrollments.stream().map(this::toEnrollmentInfo).toList(),
                bodyRecords,
                bodyRecords.isEmpty() ? null : bodyRecords.get(0)
        );
    }

    // Helper: Convert 1 ACTIVE enrollment into a client list summary row
    private TrainerClientResponse toSummary(PackageEnrollment enrollment, BodyRecord latestRecord) {
        User client = enrollment.getUser();
        return new TrainerClientResponse(
                client.getId(),
                client.getFullName(),
                client.getEmail(),
                client.getPhone(),
                client.getAvatarUrl(),
                client.getGender(),
                enrollment.getId(),
                enrollment.getWorkoutPackage().getId(),
                enrollment.getWorkoutPackage().getTitle(),
                enrollment.getStartDate(),
                enrollment.getEndDate(),
                enrollment.getStatus() != null ? enrollment.getStatus().name() : null,
                enrollment.getPtSessionsTotal(),
                enrollment.getPtSessionsRemaining(),
                latestRecord != null ? latestRecord.getRecordDate() : null,
                latestRecord != null ? latestRecord.getWeightKg() : null,
                latestRecord != null ? latestRecord.getBodyFatPct() : null
        );
    }

    // Helper: Convert a confirmed/completed PT booking into a client list summary row
    private TrainerClientResponse toSummaryFromBooking(Booking booking, BodyRecord latestRecord) {
        User client = booking.getUser();
        PackageEnrollment enrollment = booking.getEnrollment();

        String scheduleSummary = List.of(
                booking.getScheduleDays() != null ? booking.getScheduleDays() : "",
                booking.getTimeSlot() != null ? booking.getTimeSlot() : ""
        ).stream().filter(s -> !s.isBlank()).collect(java.util.stream.Collectors.joining(" · "));

        String baseTitle = (enrollment != null && enrollment.getWorkoutPackage() != null)
                ? "PT Course · " + enrollment.getWorkoutPackage().getTitle()
                : "PT Course";
        String courseLabel = scheduleSummary.isEmpty() ? baseTitle : baseTitle + " (" + scheduleSummary + ")";

        return new TrainerClientResponse(
                client.getId(),
                client.getFullName(),
                client.getEmail(),
                client.getPhone(),
                client.getAvatarUrl(),
                client.getGender(),
                enrollment != null ? enrollment.getId() : null,
                enrollment != null && enrollment.getWorkoutPackage() != null ? enrollment.getWorkoutPackage().getId() : null,
                courseLabel,
                booking.getBookingDateTime() != null ? booking.getBookingDateTime().toLocalDate() : null,
                booking.getEndDate(),
                booking.getStatus(),
                enrollment != null ? enrollment.getPtSessionsTotal() : 0,
                enrollment != null ? enrollment.getPtSessionsRemaining() : 0,
                latestRecord != null ? latestRecord.getRecordDate() : null,
                latestRecord != null ? latestRecord.getWeightKg() : null,
                latestRecord != null ? latestRecord.getBodyFatPct() : null
        );
    }

    // Helper: Convert 1 package enrollment into a child DTO
    private TrainerClientDetailResponse.EnrollmentInfo toEnrollmentInfo(PackageEnrollment enrollment) {
        return new TrainerClientDetailResponse.EnrollmentInfo(
                enrollment.getId(),
                enrollment.getWorkoutPackage().getId(),
                enrollment.getWorkoutPackage().getTitle(),
                enrollment.getStartDate(),
                enrollment.getEndDate(),
                enrollment.getStatus() != null ? enrollment.getStatus().name() : null,
                enrollment.getPtSessionsTotal(),
                enrollment.getPtSessionsRemaining(),
                enrollment.getCreatedAt()
        );
    }

    // Helper: Identify the trainer profile linked to the currently logged-in account
    private Trainer currentTrainer(String email) {
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "You are not logged in");
        }
        User user = userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User account not found!"));
        return trainerRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Account is not linked to a trainer profile!"));
    }
}