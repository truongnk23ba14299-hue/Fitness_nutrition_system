package com.fitness.service.admin;

import com.fitness.dto.admin.AdminMealRequest;
import com.fitness.dto.admin.AdminMealResponse;
import com.fitness.exception.ResourceNotFoundException;
import com.fitness.model.MealLibraryItem;
import com.fitness.repository.MealLibraryRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Sort;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminMealServiceTest {

    @Mock private MealLibraryRepository mealLibraryRepository;
    @InjectMocks private AdminMealService adminMealService;

    private static AdminMealRequest request(String name, String category) {
        return new AdminMealRequest(name, category, 350, new BigDecimal("31.5"), null, null, " 1 bowl ", " ", null);
    }

    @Test
    @DisplayName("AML-01: no status filter returns both active and inactive meals, with the chosen sort")
    void getMeals_defaultsAndSort() {
        Sort sort = Sort.by(Sort.Direction.DESC, "calories").and(Sort.by("id"));
        when(mealLibraryRepository.searchForAdmin("rice", "", List.of(true, false), sort)).thenReturn(List.of());

        assertThat(adminMealService.getMeals(" rice ", null, null, "calories", "desc")).isEmpty();
        verify(mealLibraryRepository).searchForAdmin("rice", "", List.of(true, false), sort);
    }

    @Test
    @DisplayName("AML-02: unknown sort field or direction -> 400")
    void getMeals_invalidSort_400() {
        assertThatThrownBy(() -> adminMealService.getMeals(null, null, null, "description", "asc"))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("Invalid sort field");
        assertThatThrownBy(() -> adminMealService.getMeals(null, null, null, "name", "up"))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("Invalid sort direction");
        verifyNoInteractions(mealLibraryRepository);
    }

    @Test
    @DisplayName("AML-03: new meal is active, text is trimmed and category is normalised")
    void create_normalisesInput() {
        when(mealLibraryRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        AdminMealResponse res = adminMealService.create(request("  Chicken rice ", "lunch"));

        assertThat(res.name()).isEqualTo("Chicken rice");
        assertThat(res.category()).isEqualTo("Lunch");
        assertThat(res.serving()).isEqualTo("1 bowl");
        assertThat(res.imageUrl()).isNull();
        assertThat(res.isActive()).isTrue();
    }

    @Test
    @DisplayName("AML-04: category outside Breakfast/Lunch/Dinner/Snack -> 400")
    void create_invalidCategory_400() {
        assertThatThrownBy(() -> adminMealService.create(request("Tea", "Supper")))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("Category must be one of");
    }

    @Test
    @DisplayName("AML-05: editing a meal keeps its inactive status")
    void update_keepsStatus() {
        MealLibraryItem meal = MealLibraryItem.builder().id(5L).name("Old").category("Lunch").calories(1).isActive(false).build();
        when(mealLibraryRepository.findById(5L)).thenReturn(Optional.of(meal));
        when(mealLibraryRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        AdminMealResponse res = adminMealService.update(5L, request("New", "Dinner"));

        assertThat(res.name()).isEqualTo("New");
        assertThat(res.isActive()).isFalse();
    }

    @Test
    @DisplayName("AML-06: deactivate a meal; unknown id -> not found")
    void updateStatus() {
        MealLibraryItem meal = MealLibraryItem.builder().id(5L).name("Rice").category("Lunch").calories(1).build();
        when(mealLibraryRepository.findById(5L)).thenReturn(Optional.of(meal));
        when(mealLibraryRepository.findById(9L)).thenReturn(Optional.empty());
        when(mealLibraryRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        assertThat(adminMealService.updateStatus(5L, false).isActive()).isFalse();
        assertThatThrownBy(() -> adminMealService.updateStatus(9L, false)).isInstanceOf(ResourceNotFoundException.class);
    }
}
