package com.fitness.service;

import com.fitness.dto.TrainerRequest;
import com.fitness.dto.TrainerResponse;
import com.fitness.dto.TrainerScheduleResponse;
import com.fitness.model.Booking;
import com.fitness.model.Trainer;
import com.fitness.model.TrainerBlockedSlot;
import com.fitness.model.User;
import com.fitness.repository.BookingRepository;
import com.fitness.repository.TrainerBlockedSlotRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TrainerServiceTest {

    @Mock private TrainerRepository trainerRepository;
    @Mock private BookingRepository bookingRepository;
    @Mock private TrainerBlockedSlotRepository blockedSlotRepository;
    @Mock private UserRepository userRepository;

    @InjectMocks
    private TrainerService trainerService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static Trainer trainer(long id, String name, boolean active) {
        return Trainer.builder()
                .id(id)
                .fullName(name)
                .specialty("Gym")
                .experienceYears(5)
                .isActive(active)
                .maxClasses(5)
                .build();
    }

    private static User user(long id, String email, String role) {
        return User.builder()
                .id(id)
                .fullName("User " + id)
                .email(email)
                .username(email)
                .role(role)
                .status("ACTIVE")
                .build();
    }

    private static TrainerRequest request(String fullName, String specialty, Long userId) {
        return new TrainerRequest(fullName, specialty, 4, "Bio", null, 4.5, true, userId, 6);
    }

    private static Booking booking(String timeSlot, String days) {
        Trainer t = trainer(1L, "HLV A", true);
        return Booking.builder()
                .id(100L)
                .trainer(t)
                .bookingDateTime(LocalDateTime.of(2026, 1, 5, 6, 0))
                .timeSlot(timeSlot)
                .scheduleDays(days)
                .status("CONFIRMED")
                .build();
    }

    // ---------------------------------------------------------------
    // createTrainer
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRN-01 createTrainer_valid_userRoleTrainer — create a trainer linked to a CLIENT account, and promote the account to ROLE_TRAINER")
    void createTrainer_valid_userRoleTrainer() {
        User client = user(10L, "hlv@fit.vn", "ROLE_CLIENT");
        when(userRepository.findById(10L)).thenReturn(Optional.of(client));
        when(trainerRepository.findByUser_Id(10L)).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(trainerRepository.save(any(Trainer.class))).thenAnswer(inv -> {
            Trainer t = inv.getArgument(0);
            t.setId(1L);
            return t;
        });

        TrainerResponse res = trainerService.createTrainer(request("  Nguyen Van A  ", "  Gym  ", 10L));

        ArgumentCaptor<Trainer> trainerCaptor = ArgumentCaptor.forClass(Trainer.class);
        verify(trainerRepository).save(trainerCaptor.capture());
        Trainer saved = trainerCaptor.getValue();

        assertThat(saved.getFullName()).isEqualTo("Nguyen Van A");
        assertThat(saved.getSpecialty()).isEqualTo("Gym");
        assertThat(saved.getUser()).isSameAs(client);
        assertThat(saved.getRating()).isEqualTo(4.5);
        assertThat(saved.getMaxClasses()).isEqualTo(6);
        assertThat(client.getRole()).isEqualTo("ROLE_TRAINER");
        verify(userRepository).save(client);

        assertThat(res.id()).isEqualTo(1L);
        assertThat(res.userId()).isEqualTo(10L);
        assertThat(res.userEmail()).isEqualTo("hlv@fit.vn");
    }

    // ---------------------------------------------------------------
    // getAllTrainers (public vs admin)
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRN-02 getAllTrainers_publicExcludesInactive — public users see only 2 active trainers, while admins see all 3")
    void getAllTrainers_publicExcludesInactive() {
        Trainer t1 = trainer(1L, "HLV A", true);
        Trainer t2 = trainer(2L, "HLV B", true);
        Trainer t3 = trainer(3L, "HLV C", false);

        when(bookingRepository.findByStatusIn(any())).thenReturn(List.of());
        when(trainerRepository.findByIsActiveTrue()).thenReturn(List.of(t1, t2));
        when(trainerRepository.searchTrainersForAdmin(null, null)).thenReturn(List.of(t1, t2, t3));

        List<TrainerResponse> publicList = trainerService.getAllTrainers();
        List<TrainerResponse> adminList = trainerService.getAllTrainersForAdmin(null, null);

        assertThat(publicList).hasSize(2);
        assertThat(publicList).extracting(TrainerResponse::id).containsExactly(1L, 2L);
        assertThat(publicList).allMatch(TrainerResponse::isActive);

        assertThat(adminList).hasSize(3);
        assertThat(adminList).extracting(TrainerResponse::id).containsExactly(1L, 2L, 3L);
    }

    // ---------------------------------------------------------------
    // updateTrainerStatus
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRN-03 updateTrainerStatus_inactive_hiddenPublic — deactivating a trainer removes them from the public list")
    void updateTrainerStatus_inactive_hiddenPublic() {
        Trainer t1 = trainer(1L, "HLV A", true);
        when(trainerRepository.findById(1L)).thenReturn(Optional.of(t1));
        when(trainerRepository.save(any(Trainer.class))).thenAnswer(inv -> inv.getArgument(0));

        TrainerResponse res = trainerService.updateTrainerStatus(1L, false);

        assertThat(res.isActive()).isFalse();
        assertThat(t1.getIsActive()).isFalse();

        // After deactivation, the public repository no longer returns this trainer
        when(bookingRepository.findByStatusIn(any())).thenReturn(List.of());
        when(trainerRepository.findByIsActiveTrue()).thenReturn(List.of());

        assertThat(trainerService.getAllTrainers()).isEmpty();
    }

    // ---------------------------------------------------------------
    // getTrainerById
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRN-04 getTrainerById_notFound_docsSay404_actualNull — actual implementation returns null instead of throwing a 404")
    void getTrainerById_notFound_404() {
        when(bookingRepository.countByTrainer_IdAndStatusIn(eq(99L), any())).thenReturn(0L);
        when(trainerRepository.findById(99L)).thenReturn(Optional.empty());

        TrainerResponse res = trainerService.getTrainerById(99L);

        // Actual behavior: returns null (the controller is responsible for deciding whether to return 404)
        assertThat(res).isNull();
        verify(trainerRepository).findById(99L);
    }

    // ---------------------------------------------------------------
    // getTrainerSchedule
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRN-05 getTrainerSchedule_showsBookedAndBlocked — a slot with a DAILY booking is BOOKED, a blocked slot is BLOCKED, and the rest are AVAILABLE")
    void getTrainerSchedule_showsBookedAndBlocked() {
        LocalDate date = LocalDate.of(2026, 1, 5);
        Trainer t = trainer(1L, "HLV A", true);

        when(trainerRepository.findById(1L)).thenReturn(Optional.of(t));
        when(bookingRepository.findByTrainer_IdAndStatusInOrderByBookingDateTimeAsc(eq(1L), any()))
                .thenReturn(List.of(booking("06:00-07:30", "DAILY")));
        when(blockedSlotRepository.findByTrainer_IdOrderBySlotStartAsc(1L))
                .thenReturn(List.of(TrainerBlockedSlot.builder()
                        .id(1L)
                        .trainer(t)
                        .slotStart(LocalDateTime.of(date, LocalTime.of(8, 0)))
                        .reason("On leave")
                        .build()));

        TrainerScheduleResponse res = trainerService.getTrainerSchedule(1L, date);

        assertThat(res.trainerId()).isEqualTo(1L);
        assertThat(res.date()).isEqualTo(date);
        assertThat(res.activeClasses()).isEqualTo(1L);
        assertThat(res.remainingClasses()).isEqualTo(4L);
        assertThat(res.busyBookings()).hasSize(1);
        assertThat(res.busyBookings().get(0).userId()).isNull(); // public: hides the member's identity

        assertThat(slotStatus(res, "06:00-07:30")).isEqualTo("BOOKED");
        assertThat(slotStatus(res, "08:00-09:30")).isEqualTo("BLOCKED");
        assertThat(slotStatus(res, "14:00-15:30")).isEqualTo("AVAILABLE");
        assertThat(res.slots()).hasSize(PtScheduleSlots.STANDARD_SLOTS.size());
    }

    private static String slotStatus(TrainerScheduleResponse res, String code) {
        return res.slots().stream()
                .filter(s -> s.code().equals(code))
                .findFirst()
                .map(TrainerScheduleResponse.ScheduleSlot::status)
                .orElseThrow();
    }
}