package com.fitness.service.workout;

import com.fitness.dto.workout.WorkoutPlanDayRequest;
import com.fitness.dto.workout.WorkoutPlanRequest;
import com.fitness.dto.workout.WorkoutPlanResponse;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.model.WorkoutPlan;
import com.fitness.repository.EquipmentRepository;
import com.fitness.repository.NotificationRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import com.fitness.repository.WorkoutPlanRepository;
import com.fitness.service.booking.TrainerRelationshipService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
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
class WorkoutPlanServiceTest {

    @Mock private WorkoutPlanRepository workoutPlanRepository;
    @Mock private UserRepository userRepository;
    @Mock private TrainerRepository trainerRepository;
    @Mock private EquipmentRepository equipmentRepository;
    @Mock private TrainerRelationshipService trainerRelationshipService;
    @Mock private NotificationRepository notificationRepository;

    @InjectMocks
    private WorkoutPlanService workoutPlanService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static User user(Long id, String fullName, String role) {
        return User.builder()
                .id(id)
                .fullName(fullName)
                .role(role)
                .build();
    }

    private static Trainer trainer(Long id, User user) {
        return Trainer.builder()
                .id(id)
                .user(user)
                .fullName(user != null ? user.getFullName() : "Trainer")
                .build();
    }

    private static WorkoutPlanDayRequest day(int dayIndex) {
        WorkoutPlanDayRequest d = new WorkoutPlanDayRequest();
        d.setDayIndex(dayIndex);
        d.setTitle("Session " + dayIndex);
        d.setFocus("Chest");
        return d;
    }

    private static WorkoutPlanRequest request(Long clientId, String title, List<WorkoutPlanDayRequest> days) {
        WorkoutPlanRequest r = new WorkoutPlanRequest();
        r.setClientId(clientId);
        r.setTitle(title);
        r.setStatus("ACTIVE");
        r.setDays(days);
        return r;
    }

    // ===============================================================
    // createPlan
    // ===============================================================
    @Test
    @DisplayName("WKP-01 createPlan_duplicateDayIndex_rejected")
    void createPlan_duplicateDayIndex_rejected() {
        User trainerUser = user(2L, "Trainer An", "ROLE_TRAINER");
        Trainer trainer = trainer(10L, trainerUser);
        User client = user(1L, "Client Binh", "ROLE_CLIENT");

        when(userRepository.findByLoginId("trainer@fit.vn")).thenReturn(Optional.of(trainerUser));
        when(trainerRepository.findByUser_Id(2L)).thenReturn(Optional.of(trainer));
        when(userRepository.findById(1L)).thenReturn(Optional.of(client));
        when(trainerRelationshipService.isManagedClient(10L, 1L)).thenReturn(true);

        // Two days with dayIndex=1 -> violates unique constraint (plan_id, day_index)
        WorkoutPlanRequest req = request(1L, "Week 1 plan", List.of(day(1), day(1)));

        assertThatThrownBy(() -> workoutPlanService.createPlan("trainer@fit.vn", req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Duplicate training day");
        verify(workoutPlanRepository, never()).save(any(WorkoutPlan.class));
    }

    @Test
    @DisplayName("WKP-02 createPlan_notManagedClient_403")
    void createPlan_notManagedClient_403() {
        User trainerUser = user(2L, "Trainer An", "ROLE_TRAINER");
        Trainer trainer = trainer(10L, trainerUser);
        User client = user(5L, "Unknown client", "ROLE_CLIENT");

        when(userRepository.findByLoginId("trainer@fit.vn")).thenReturn(Optional.of(trainerUser));
        when(trainerRepository.findByUser_Id(2L)).thenReturn(Optional.of(trainer));
        when(userRepository.findById(5L)).thenReturn(Optional.of(client));
        when(trainerRelationshipService.isManagedClient(10L, 5L)).thenReturn(false);

        WorkoutPlanRequest req = request(5L, "Workout plan", List.of(day(1)));

        assertThatThrownBy(() -> workoutPlanService.createPlan("trainer@fit.vn", req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("is not assigned to you");
        verify(workoutPlanRepository, never()).save(any(WorkoutPlan.class));
    }

    // ===============================================================
    // getPlanById
    // ===============================================================
    @Test
    @DisplayName("WKP-03 getPlanById_otherClient_403or404")
    void getPlanById_otherClient_forbidden() {
        User otherClient = user(5L, "Stranger", "ROLE_CLIENT");
        User owner = user(1L, "Plan owner", "ROLE_CLIENT");
        User trainerUser = user(2L, "Trainer An", "ROLE_TRAINER");

        WorkoutPlan plan = WorkoutPlan.builder()
                .id(99L)
                .client(owner)
                .trainer(trainer(10L, trainerUser))
                .title("Someone else's plan")
                .status("ACTIVE")
                .build();

        when(userRepository.findByLoginId("other@fit.vn")).thenReturn(Optional.of(otherClient));
        when(workoutPlanRepository.findById(99L)).thenReturn(Optional.of(plan));

        // Not the owner, not the assigned trainer, not ADMIN -> 403
        assertThatThrownBy(() -> workoutPlanService.getPlanById("other@fit.vn", 99L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }

    // ===============================================================
    // updatePlan
    // ===============================================================
    @Test
    @DisplayName("WKP-04 updatePlan_otherTrainer_403")
    void updatePlan_otherTrainer_forbidden() {
        User trainerUser = user(2L, "Trainer An", "ROLE_TRAINER");
        Trainer currentTrainer = trainer(10L, trainerUser);
        Trainer otherTrainer = trainer(99L, user(3L, "Other trainer", "ROLE_TRAINER"));

        WorkoutPlan plan = WorkoutPlan.builder()
                .id(99L)
                .client(user(1L, "Client Binh", "ROLE_CLIENT"))
                .trainer(otherTrainer)
                .title("Another trainer's plan")
                .status("ACTIVE")
                .build();

        when(userRepository.findByLoginId("trainer@fit.vn")).thenReturn(Optional.of(trainerUser));
        when(workoutPlanRepository.findById(99L)).thenReturn(Optional.of(plan));
        when(trainerRepository.findByUser_Id(2L)).thenReturn(Optional.of(currentTrainer));

        WorkoutPlanRequest req = request(1L, "Edit plan", List.of(day(1)));

        assertThatThrownBy(() -> workoutPlanService.updatePlan("trainer@fit.vn", 99L, req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("can only edit workout plans you created");
        verify(workoutPlanRepository, never()).save(any(WorkoutPlan.class));
    }

    // ===============================================================
    // getPlansForClient
    // ===============================================================
    @Test
    @DisplayName("WKP-05 getPlansForClient_trainerManaged_ok")
    void getPlansForClient_trainerManaged_ok() {
        User trainerUser = user(2L, "Trainer An", "ROLE_TRAINER");
        Trainer trainer = trainer(10L, trainerUser);
        User client = user(1L, "Client Binh", "ROLE_CLIENT");

        WorkoutPlan plan = WorkoutPlan.builder()
                .id(50L)
                .client(client)
                .trainer(trainer)
                .title("Week 1 plan")
                .status("ACTIVE")
                .createdAt(LocalDateTime.now())
                .build();

        when(userRepository.findByLoginId("trainer@fit.vn")).thenReturn(Optional.of(trainerUser));
        when(trainerRepository.findByUser_Id(2L)).thenReturn(Optional.of(trainer));
        when(trainerRelationshipService.isManagedClient(10L, 1L)).thenReturn(true);
        when(workoutPlanRepository
                .findByClient_IdAndTrainer_IdOrderByCreatedAtDescIdDesc(1L, 10L))
                .thenReturn(List.of(plan));

        List<WorkoutPlanResponse> result = workoutPlanService.getPlansForClient("trainer@fit.vn", 1L);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getTitle()).isEqualTo("Week 1 plan");
        assertThat(result.get(0).getClientId()).isEqualTo(1L);
        assertThat(result.get(0).getTrainerId()).isEqualTo(10L);
        verify(workoutPlanRepository, never()).findByClient_IdOrderByCreatedAtDescIdDesc(anyLong());
    }
}
