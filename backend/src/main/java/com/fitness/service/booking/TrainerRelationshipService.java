package com.fitness.service.booking;

import com.fitness.model.Booking;
import com.fitness.model.PackageEnrollment;
import com.fitness.model.Trainer;
import com.fitness.repository.BookingRepository;
import com.fitness.repository.TrainerClientRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Nguồn chân lý duy nhất cho quan hệ phụ trách HLV <-> Học viên.
 * Hợp nhất cả đăng ký gói tập (package_enrollments.trainer_id)
 * và khóa tập PT đã được xác nhận/hoàn thành (bookings với CONFIRMED / COMPLETED).
 */
@Service
@RequiredArgsConstructor
public class TrainerRelationshipService {

    public static final List<String> MANAGED_BOOKING_STATUSES = List.of("CONFIRMED", "COMPLETED");

    private final TrainerClientRepository trainerClientRepository;
    private final BookingRepository bookingRepository;

    public record AssignedTrainer(Trainer trainer, String relationType) {}

    @Transactional(readOnly = true)
    public boolean isManagedClient(Long trainerId, Long clientId) {
        if (trainerId == null || clientId == null) {
            return false;
        }
        return trainerClientRepository.existsByTrainer_IdAndUser_Id(trainerId, clientId)
                || bookingRepository.existsByTrainer_IdAndUser_IdAndStatusIn(
                        trainerId, clientId, MANAGED_BOOKING_STATUSES);
    }

    @Transactional(readOnly = true)
    public boolean hasPendingPtBooking(Long clientId) {
        if (clientId == null) {
            return false;
        }
        return bookingRepository.existsByUser_IdAndStatusIn(clientId, List.of("PENDING"));
    }

    @Transactional(readOnly = true)
    public List<AssignedTrainer> findAssignedTrainersForClient(Long clientId) {
        if (clientId == null) {
            return List.of();
        }
        Map<Long, AssignedTrainer> byTrainerId = new LinkedHashMap<>();

        List<Booking> bookings = bookingRepository.findByUser_IdAndStatusInOrderByBookingDateTimeDesc(
                clientId, MANAGED_BOOKING_STATUSES);

        // Ưu tiên khóa đang CONFIRMED trước các khóa COMPLETED
        for (Booking b : bookings) {
            if ("CONFIRMED".equalsIgnoreCase(b.getStatus()) && b.getTrainer() != null) {
                byTrainerId.putIfAbsent(b.getTrainer().getId(), new AssignedTrainer(b.getTrainer(), "BOOKING"));
            }
        }
        for (Booking b : bookings) {
            if (b.getTrainer() != null) {
                byTrainerId.putIfAbsent(b.getTrainer().getId(), new AssignedTrainer(b.getTrainer(), "BOOKING"));
            }
        }

        List<PackageEnrollment> enrollments = trainerClientRepository
                .findByUser_IdAndTrainerIsNotNullOrderByCreatedAtDesc(clientId);
        for (PackageEnrollment e : enrollments) {
            if (e.getTrainer() != null) {
                byTrainerId.putIfAbsent(e.getTrainer().getId(), new AssignedTrainer(e.getTrainer(), "ENROLLMENT"));
            }
        }

        return List.copyOf(byTrainerId.values());
    }

    @Transactional(readOnly = true)
    public Optional<Trainer> findDefaultTrainerForClient(Long clientId) {
        return findAssignedTrainersForClient(clientId).stream()
                .map(AssignedTrainer::trainer)
                .findFirst();
    }
}
