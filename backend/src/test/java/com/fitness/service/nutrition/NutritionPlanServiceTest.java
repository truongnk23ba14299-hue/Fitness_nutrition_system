package com.fitness.service.nutrition;

import com.fitness.dto.nutrition.NutritionPlanItemRequest;
import com.fitness.dto.nutrition.NutritionPlanItemResponse;
import com.fitness.dto.nutrition.NutritionPlanRequest;
import com.fitness.dto.nutrition.NutritionPlanResponse;
import com.fitness.model.NutritionPlan;
import com.fitness.model.NutritionPlanItem;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.MealLibraryRepository;
import com.fitness.repository.NotificationRepository;
import com.fitness.repository.NutritionPlanRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import com.fitness.service.booking.TrainerRelationshipService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NutritionPlanServiceTest {

    @Mock private NutritionPlanRepository nutritionPlanRepository;
    @Mock private MealLibraryRepository mealLibraryRepository;
    @Mock private UserRepository userRepository;
    @Mock private TrainerRepository trainerRepository;
    @Mock private TrainerRelationshipService trainerRelationshipService;
    @Mock private NotificationRepository notificationRepository;

    @InjectMocks
    private NutritionPlanService nutritionPlanService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static User user(Long id, String role, String fullName) {
        return User.builder()
                .id(id)
                .fullName(fullName)
                .email("user" + id + "@fit.vn")
                .role(role)
                .status("ACTIVE")
                .build();
    }

    private static Trainer trainer(Long id, User owner) {
        return Trainer.builder()
                .id(id)
                .user(owner)
                .fullName(owner.getFullName())
                .build();
    }

    private static NutritionPlanItemRequest item(String slot, String name, int calories, int sortOrder) {
        NutritionPlanItemRequest req = new NutritionPlanItemRequest();
        req.setMealSlot(slot);
        req.setCustomName(name);
        req.setCalories(calories);
        req.setSortOrder(sortOrder);
        return req;
    }

    private static NutritionPlan plan(Long id, User client, String title) {
        return NutritionPlan.builder()
                .id(id)
                .client(client)
                .title(title)
                .status("ACTIVE")
                .build();
    }

    // ===============================================================
    // createPlan
    // ===============================================================
    @Test
    @DisplayName("NPL-01 createPlan_valid_itemsSortedSaved: plan + 3 items → all saved, correct sort_order")
    void createPlan_valid_itemsSortedSaved() {
        User trainerUser = user(10L, "ROLE_TRAINER", "HLV A");
        Trainer trainer = trainer(5L, trainerUser);
        User client = user(1L, "ROLE_CLIENT", "Client A");

        NutritionPlanRequest request = new NutritionPlanRequest();
        request.setClientId(1L);
        request.setTitle("  Muscle gain plan  ");
        request.setGoal("  muscle  ");
        request.setItems(List.of(
                item("Breakfast", "  Oatmeal  ", 300, 2),
                item("Lunch", "Chicken breast", 500, 0),
                item("Dinner", "Salmon", 700, 1)));

        when(userRepository.findByLoginId("hlv@fit.vn")).thenReturn(Optional.of(trainerUser));
        when(trainerRepository.findByUser_Id(10L)).thenReturn(Optional.of(trainer));
        when(userRepository.findById(1L)).thenReturn(Optional.of(client));
        when(trainerRelationshipService.isManagedClient(5L, 1L)).thenReturn(true);
        when(nutritionPlanRepository.findByClient_IdOrderByCreatedAtDescIdDesc(1L))
                .thenReturn(List.of());
        when(nutritionPlanRepository.saveAndFlush(any(NutritionPlan.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        NutritionPlanResponse response = nutritionPlanService.createPlan("hlv@fit.vn", request);

        ArgumentCaptor<NutritionPlan> captor = ArgumentCaptor.forClass(NutritionPlan.class);
        verify(nutritionPlanRepository).saveAndFlush(captor.capture());
        NutritionPlan saved = captor.getValue();

        assertThat(saved.getItems()).hasSize(3);
        assertThat(saved.getItems())
                .extracting(NutritionPlanItem::getSortOrder)
                .containsExactly(2, 0, 1);
        assertThat(saved.getTitle()).isEqualTo("Muscle gain plan");
        assertThat(saved.getGoal()).isEqualTo("MUSCLE");
        assertThat(saved.getStatus()).isEqualTo("ACTIVE");

        // Response sorts items by sort_order ascending
        assertThat(response.getItems())
                .extracting(NutritionPlanItemResponse::getSortOrder)
                .containsExactly(0, 1, 2);
        assertThat(response.getTotalCalories()).isEqualTo(1500);
        assertThat(response.getClientId()).isEqualTo(1L);
        assertThat(response.getTrainerId()).isEqualTo(5L);
        assertThat(response.getStatus()).isEqualTo("ACTIVE");
    }

    @Test
    @DisplayName("NPL-02 createPlan_notManagedClient_403: trainer creates for an unassigned client → 403")
    void createPlan_notManagedClient_403() {
        User trainerUser = user(10L, "ROLE_TRAINER", "HLV A");
        Trainer trainer = trainer(5L, trainerUser);
        User client = user(2L, "ROLE_CLIENT", "Client B");

        NutritionPlanRequest request = new NutritionPlanRequest();
        request.setClientId(2L);
        request.setTitle("Meal plan");
        request.setItems(List.of(item("Breakfast", "Oatmeal", 300, 0)));

        when(userRepository.findByLoginId("hlv@fit.vn")).thenReturn(Optional.of(trainerUser));
        when(trainerRepository.findByUser_Id(10L)).thenReturn(Optional.of(trainer));
        when(userRepository.findById(2L)).thenReturn(Optional.of(client));
        when(trainerRelationshipService.isManagedClient(5L, 2L)).thenReturn(false);

        assertThatThrownBy(() -> nutritionPlanService.createPlan("hlv@fit.vn", request))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("This client is not assigned to you");

        verify(nutritionPlanRepository, never()).saveAndFlush(any());
    }

    // ===============================================================
    // getMyPlans
    // ===============================================================
    @Test
    @DisplayName("NPL-03 getMyPlans_onlyOwn: A has 2 plans → returns only A's 2 plans")
    void getMyPlans_onlyOwn() {
        User clientA = user(1L, "ROLE_CLIENT", "Client A");
        NutritionPlan plan1 = plan(101L, clientA, "Plan A1");
        NutritionPlan plan2 = plan(102L, clientA, "Plan A2");

        when(userRepository.findByLoginId("a@fit.vn")).thenReturn(Optional.of(clientA));
        when(nutritionPlanRepository.findByClient_IdOrderByCreatedAtDescIdDesc(1L))
                .thenReturn(List.of(plan1, plan2));

        List<NutritionPlanResponse> result = nutritionPlanService.getMyPlans("a@fit.vn");

        assertThat(result).hasSize(2);
        assertThat(result).extracting(NutritionPlanResponse::getClientId)
                .containsOnly(1L);
        assertThat(result).extracting(NutritionPlanResponse::getId)
                .containsExactlyInAnyOrder(101L, 102L);

        verify(nutritionPlanRepository).findByClient_IdOrderByCreatedAtDescIdDesc(1L);
        verify(nutritionPlanRepository, never()).findByClient_IdOrderByCreatedAtDescIdDesc(2L);
    }
}
