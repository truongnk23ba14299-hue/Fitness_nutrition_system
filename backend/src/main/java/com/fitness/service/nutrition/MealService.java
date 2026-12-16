package com.fitness.service.nutrition;

import com.fitness.dto.nutrition.MealResponse;
import com.fitness.model.MealLibraryItem;
import com.fitness.repository.MealLibraryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class MealService {

    private final MealLibraryRepository mealLibraryRepository;

    @Transactional(readOnly = true)
    public List<MealResponse> getMeals(String category) {
        List<MealLibraryItem> meals = (category == null || category.isBlank())
                ? mealLibraryRepository.findByIsActiveTrueOrderByCategoryAscNameAsc()
                : mealLibraryRepository.findByIsActiveTrueAndCategoryIgnoreCaseOrderByNameAsc(category.trim());
        return meals.stream().map(MealService::toResponse).toList();
    }

    public static MealResponse toResponse(MealLibraryItem m) {
        return MealResponse.builder()
                .id(m.getId())
                .name(m.getName())
                .category(m.getCategory())
                .calories(m.getCalories())
                .proteinG(m.getProteinG())
                .carbsG(m.getCarbsG())
                .fatG(m.getFatG())
                .serving(m.getServing())
                .imageUrl(m.getImageUrl())
                .description(m.getDescription())
                .build();
    }
}
