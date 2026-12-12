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
                .serving("1 bát")
                .imageUrl("https://cdn.fit.vn/meal-" + id + ".jpg")
                .description("Mô tả món " + id)
                .isActive(true)
                .build();
    }

    // ===============================================================
    // getMeals
    // ===============================================================
    @Test
    @DisplayName("MEL-01 getMeals_filterByKeyword")
    void getMeals_filterByKeyword() {
        // MealService.getMeals chỉ nhận tham số category, KHÔNG có tham số keyword.
        // Lọc theo từ khoá "gà" được thực hiện phía client trên toàn bộ danh sách trả về.
        List<MealLibraryItem> all = List.of(
                meal(1L, "Ức gà áp chảo", "Bữa trưa", 350),
                meal(2L, "Cơm gà xé", "Bữa trưa", 520),
                meal(3L, "Salad cá hồi", "Bữa tối", 280));

        when(mealLibraryRepository.findByIsActiveTrueOrderByCategoryAscNameAsc()).thenReturn(all);

        List<MealResponse> res = mealService.getMeals(null);

        assertThat(res).hasSize(3);
        List<String> matched = res.stream()
                .map(MealResponse::getName)
                .filter(name -> name.toLowerCase().contains("gà"))
                .toList();
        assertThat(matched).containsExactly("Ức gà áp chảo", "Cơm gà xé");
        verify(mealLibraryRepository).findByIsActiveTrueOrderByCategoryAscNameAsc();

        // Truyền chuỗi "gà" vào tham số category -> repository coi đó là tên danh mục, không phải keyword
        when(mealLibraryRepository.findByIsActiveTrueAndCategoryIgnoreCaseOrderByNameAsc("gà"))
                .thenReturn(List.of());

        assertThat(mealService.getMeals("gà")).isEmpty();
        verify(mealLibraryRepository).findByIsActiveTrueAndCategoryIgnoreCaseOrderByNameAsc("gà");
    }

    // ===============================================================
    // toResponse
    // ===============================================================
    @Test
    @DisplayName("MEL-02 toResponse_mapsAllFields")
    void toResponse_mapsAllFields() {
        MealLibraryItem entity = meal(7L, "Ức gà áp chảo", "Bữa trưa", 350);

        MealResponse res = MealService.toResponse(entity);

        assertThat(res.getId()).isEqualTo(7L);
        assertThat(res.getName()).isEqualTo("Ức gà áp chảo");
        assertThat(res.getCategory()).isEqualTo("Bữa trưa");
        assertThat(res.getCalories()).isEqualTo(350);
        assertThat(res.getProteinG()).isEqualByComparingTo("31.5");
        assertThat(res.getCarbsG()).isEqualByComparingTo("42.0");
        assertThat(res.getFatG()).isEqualByComparingTo("8.5");
        assertThat(res.getServing()).isEqualTo("1 bát");
        assertThat(res.getImageUrl()).isEqualTo("https://cdn.fit.vn/meal-7.jpg");
        assertThat(res.getDescription()).isEqualTo("Mô tả món 7");
    }
}
