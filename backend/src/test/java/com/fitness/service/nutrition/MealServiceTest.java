package com.fitness.service.nutrition;

import com.fitness.dto.nutrition.MealResponse;
import com.fitness.model.MealLibraryItem;
import com.fitness.repository.MealLibraryRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MealServiceTest {

    @Mock private MealLibraryRepository mealLibraryRepository;

    @InjectMocks
    private MealService mealService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static MealLibraryItem meal(Long id, String name, String category, int calories) {
        return MealLibraryItem.builder()
                .id(id)
                .name(name)
                .category(category)
                .calories(calories)
                .proteinG(new BigDecimal("31.5"))
                .carbsG(new BigDecimal("42.0"))
                .fatG(new BigDecimal("8.5"))
                .serving("1 bowl")
                .imageUrl("https://cdn.fit.vn/meal-" + id + ".jpg")
                .description("Meal description " + id)
                .isActive(true)
                .build();
    }

    // ===============================================================
    // getMeals
    // ===============================================================
    @Test
    @DisplayName("MEL-01 getMeals_filterByKeyword")
    void getMeals_filterByKeyword() {
        // MealService.getMeals only takes a category parameter, NOT a keyword parameter.
        // Filtering by the keyword "chicken" is done client-side over the full returned list.
        List<MealLibraryItem> all = List.of(
                meal(1L, "Pan-seared chicken breast", "Lunch", 350),
                meal(2L, "Shredded chicken rice", "Lunch", 520),
                meal(3L, "Salmon salad", "Dinner", 280));

        when(mealLibraryRepository.findByIsActiveTrueOrderByCategoryAscNameAsc()).thenReturn(all);

        List<MealResponse> res = mealService.getMeals(null);

        assertThat(res).hasSize(3);
        List<String> matched = res.stream()
                .map(MealResponse::getName)
                .filter(name -> name.toLowerCase().contains("chicken"))
                .toList();
        assertThat(matched).containsExactly("Pan-seared chicken breast", "Shredded chicken rice");
        verify(mealLibraryRepository).findByIsActiveTrueOrderByCategoryAscNameAsc();

        // Passing "chicken" as the category -> the repository treats it as a category name, not a keyword
        when(mealLibraryRepository.findByIsActiveTrueAndCategoryIgnoreCaseOrderByNameAsc("chicken"))
                .thenReturn(List.of());

        assertThat(mealService.getMeals("chicken")).isEmpty();
        verify(mealLibraryRepository).findByIsActiveTrueAndCategoryIgnoreCaseOrderByNameAsc("chicken");
    }

    // ===============================================================
    // toResponse
    // ===============================================================
    @Test
    @DisplayName("MEL-02 toResponse_mapsAllFields")
    void toResponse_mapsAllFields() {
        MealLibraryItem entity = meal(7L, "Pan-seared chicken breast", "Lunch", 350);

        MealResponse res = MealService.toResponse(entity);

        assertThat(res.getId()).isEqualTo(7L);
        assertThat(res.getName()).isEqualTo("Pan-seared chicken breast");
        assertThat(res.getCategory()).isEqualTo("Lunch");
        assertThat(res.getCalories()).isEqualTo(350);
        assertThat(res.getProteinG()).isEqualByComparingTo("31.5");
        assertThat(res.getCarbsG()).isEqualByComparingTo("42.0");
        assertThat(res.getFatG()).isEqualByComparingTo("8.5");
        assertThat(res.getServing()).isEqualTo("1 bowl");
        assertThat(res.getImageUrl()).isEqualTo("https://cdn.fit.vn/meal-7.jpg");
        assertThat(res.getDescription()).isEqualTo("Meal description 7");
    }
}
