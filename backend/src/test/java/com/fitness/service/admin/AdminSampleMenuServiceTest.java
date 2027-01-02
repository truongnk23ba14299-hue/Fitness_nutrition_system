package com.fitness.service.admin;

import com.fitness.dto.admin.SampleMenuRequest;
import com.fitness.dto.nutrition.SampleMenuResponse;
import com.fitness.exception.ResourceNotFoundException;
import com.fitness.model.MealLibraryItem;
import com.fitness.model.SampleMenu;
import com.fitness.model.SampleMenuItem;
import com.fitness.repository.MealLibraryRepository;
import com.fitness.repository.SampleMenuRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminSampleMenuServiceTest {

    @Mock private SampleMenuRepository sampleMenuRepository;
    @Mock private MealLibraryRepository mealLibraryRepository;
    @InjectMocks private AdminSampleMenuService service;

    private static MealLibraryItem meal(long id, int calories, boolean active) {
        return MealLibraryItem.builder().id(id).name("Meal " + id).category("Lunch")
                .calories(calories).proteinG(new BigDecimal("10.5")).isActive(active).build();
    }

    private static SampleMenuRequest request(String status, SampleMenuRequest.Item... items) {
        return new SampleMenuRequest(" Fat loss ", null, "fat_loss", status, List.of(items));
    }

    private static SampleMenuRequest.Item item(long mealId, String slot, String servings) {
        return new SampleMenuRequest.Item(mealId, slot, servings == null ? null : new BigDecimal(servings));
    }

    private static SampleMenu menuWith(MealLibraryItem meal, String status) {
        SampleMenu menu = SampleMenu.builder().id(1L).title("Old").status(status).items(new ArrayList<>()).build();
        menu.getItems().add(SampleMenuItem.builder().menu(menu).meal(meal).mealSlot("Lunch").build());
        return menu;
    }

    private void saveReturnsArgument() {
        when(sampleMenuRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    @DisplayName("SMN-01: new menu is a draft; calories = meal calories x servings, total is the sum")
    void create_calculatesCalories() {
        when(mealLibraryRepository.findById(1L)).thenReturn(Optional.of(meal(1, 333, true)));
        when(mealLibraryRepository.findById(2L)).thenReturn(Optional.of(meal(2, 200, true)));
        saveReturnsArgument();

        SampleMenuResponse res = service.create(request(null, item(1, "Breakfast", "1.5"), item(2, "Dinner", null)));

        assertThat(res.status()).isEqualTo("DRAFT");
        assertThat(res.title()).isEqualTo("Fat loss");
        assertThat(res.goal()).isEqualTo("FAT_LOSS");
        assertThat(res.items()).extracting(SampleMenuResponse.Item::calories).containsExactly(500, 200);
        assertThat(res.items().get(0).proteinG()).isEqualByComparingTo("15.8");
        assertThat(res.totalCalories()).isEqualTo(700);
    }

    @Test
    @DisplayName("SMN-02: inactive meal cannot be added to a new menu -> 400")
    void create_inactiveMeal_400() {
        when(mealLibraryRepository.findById(1L)).thenReturn(Optional.of(meal(1, 300, false)));

        assertThatThrownBy(() -> service.create(request(null, item(1, "Lunch", "1"))))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("is inactive");
        verify(sampleMenuRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("SMN-03: editing keeps PUBLISHED status and a meal that was deactivated later")
    void update_keepsStatusAndExistingInactiveMeal() {
        MealLibraryItem inactive = meal(1, 300, false);
        when(sampleMenuRepository.findWithItemsById(1L)).thenReturn(Optional.of(menuWith(inactive, "PUBLISHED")));
        when(mealLibraryRepository.findById(1L)).thenReturn(Optional.of(inactive));
        saveReturnsArgument();

        SampleMenuResponse res = service.update(1L, request(null, item(1, "Lunch", "2")));

        assertThat(res.status()).isEqualTo("PUBLISHED");
        assertThat(res.items()).hasSize(1);
        assertThat(res.totalCalories()).isEqualTo(600);
    }

    @Test
    @DisplayName("SMN-04: unknown slot, goal or status -> 400")
    void invalidValues_400() {
        assertThatThrownBy(() -> service.create(request(null, item(1, "Brunch", "1"))))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("Invalid meal slot");

        when(mealLibraryRepository.findById(1L)).thenReturn(Optional.of(meal(1, 300, true)));
        assertThatThrownBy(() -> service.create(
                new SampleMenuRequest("A", null, "BULK", null, List.of(item(1, "Lunch", "1")))))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("Invalid goal");

        when(sampleMenuRepository.findWithItemsById(1L)).thenReturn(Optional.of(menuWith(meal(1, 300, true), "DRAFT")));
        assertThatThrownBy(() -> service.updateStatus(1L, "HIDDEN"))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("DRAFT or PUBLISHED");
    }

    @Test
    @DisplayName("SMN-05: publish a draft; delete an unknown menu -> not found")
    void publishAndDelete() {
        when(sampleMenuRepository.findWithItemsById(1L)).thenReturn(Optional.of(menuWith(meal(1, 300, true), "DRAFT")));
        when(sampleMenuRepository.findWithItemsById(9L)).thenReturn(Optional.empty());
        saveReturnsArgument();

        assertThat(service.updateStatus(1L, "published").status()).isEqualTo("PUBLISHED");
        assertThatThrownBy(() -> service.delete(9L)).isInstanceOf(ResourceNotFoundException.class);
    }
}
