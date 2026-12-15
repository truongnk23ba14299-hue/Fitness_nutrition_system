
package com.fitness.service;

import com.fitness.dto.TrainerClientResponse;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.PackageEnrollment;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.model.WorkoutPackage;
import com.fitness.repository.BodyRecordRepository;
import com.fitness.repository.BookingRepository;
import com.fitness.repository.TrainerClientRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TrainerClientServiceTest {

    @Mock private TrainerRepository trainerRepository;
    @Mock private UserRepository userRepository;
    @Mock private TrainerClientRepository trainerClientRepository;
    @Mock private BodyRecordRepository bodyRecordRepository;
    @Mock private BookingRepository bookingRepository;
    @Mock private TrainerRelationshipService trainerRelationshipService;

    @InjectMocks
    private TrainerClientService trainerClientService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static User user(long id, String name, String email) {
        return User.builder()
                .id(id)
                .fullName(name)
                .email(email)
                .username(email)
                .role("ROLE_CLIENT")
                .status("ACTIVE")
                .build();
    }

    private static Trainer trainer(long id, User owner) {
        return Trainer.builder()
                .id(id)
                .user(owner)
                .fullName("Trainer A")
                .specialty("Gym")
                .isActive(true)
                .maxClasses(5)
                .build();
    }

    private static PackageEnrollment enrollment(long id, User client, String packageTitle) {
        WorkoutPackage pkg = WorkoutPackage.builder()
                .id(id * 10)
                .title(packageTitle)
                .price(new BigDecimal("2000000"))
                .durationMonths(1)
                .build();
        return PackageEnrollment.builder()
                .id(id)
                .user(client)
                .workoutPackage(pkg)
                .startDate(LocalDate.of(2026, 1, 1))
                .endDate(LocalDate.of(2026, 1, 31))
                .status(EnrollmentStatus.ACTIVE)
                .ptSessionsTotal(10)
                .ptSessionsRemaining(6)
                .build();
    }

    private void stubCurrentTrainer(String email, User owner, Trainer trainer) {
        when(userRepository.findByLoginId(email)).thenReturn(Optional.of(owner));
        when(trainerRepository.findByUser_Id(owner.getId())).thenReturn(Optional.of(trainer));
    }

    // ---------------------------------------------------------------
    // getMyClients
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRC-01 getMyClients_onlyAssigned — returns exactly 2 assigned clients with active packages, excluding unrelated users")
    void getMyClients_onlyAssigned() {
        User owner = user(5L, "Trainer A", "hlv@fit.vn");
        Trainer trainer = trainer(3L, owner);
        User c1 = user(11L, "Client 1", "hv1@fit.vn");
        User c2 = user(12L, "Client 2", "hv2@fit.vn");

        stubCurrentTrainer("hlv@fit.vn", owner, trainer);
        when(trainerClientRepository.findByTrainer_IdOrderByCreatedAtDesc(3L))
                .thenReturn(List.of(
                        enrollment(100L, c1, "Personal Training Package"),
                        enrollment(101L, c2, "12-Session PT Package")
                ));
        when(bookingRepository.findByTrainer_IdAndStatusInOrderByBookingDateTimeDesc(anyLong(), any()))
                .thenReturn(List.of());
        when(bodyRecordRepository.findByUser_IdInOrderByRecordDateDescIdDesc(any()))
                .thenReturn(List.of());

        List<TrainerClientResponse> clients = trainerClientService.getMyClients("hlv@fit.vn");

        assertThat(clients).hasSize(2);
        assertThat(clients).extracting(TrainerClientResponse::userId).containsExactly(11L, 12L);
        assertThat(clients).extracting(TrainerClientResponse::packageName)
                .containsExactly("Personal Training Package", "12-Session PT Package");
        assertThat(clients).allMatch(c -> "ACTIVE".equals(c.status()));
        assertThat(clients).allMatch(c -> c.enrollmentId() != null);
        assertThat(clients).allMatch(c -> c.ptSessionsRemaining() == 6);
    }

    // ---------------------------------------------------------------
    // getClientDetail
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRC-02 getClientDetail_notManaged_403 — throws FORBIDDEN when the client is not managed by the trainer, without accessing the client's records")
    void getClientDetail_notManaged_403() {
        User owner = user(5L, "Trainer A", "hlv@fit.vn");
        Trainer trainer = trainer(3L, owner);

        stubCurrentTrainer("hlv@fit.vn", owner, trainer);
        when(trainerRelationshipService.isManagedClient(3L, 99L)).thenReturn(false);

        assertThatThrownBy(() -> trainerClientService.getClientDetail(99L, "hlv@fit.vn"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("is not managed");

        verify(userRepository, never()).findById(anyLong());
        verify(bodyRecordRepository, never()).findByUser_IdOrderByRecordDateDescIdDesc(anyLong());
    }
}
