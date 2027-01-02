package com.fitness.dto.admin;

import com.fitness.model.MealLibraryItem;

import java.math.BigDecimal;

public record AdminMealResponse(
        Long id,
        String name,
        String category,
        Integer calories,
        BigDecimal proteinG,
        BigDecimal carbsG,
        BigDecimal fatG,
        String serving,
        String imageUrl,
        String description,
        Boolean isActive
) {
    public static AdminMealResponse fromEntity(MealLibraryItem m) {
        return new AdminMealResponse(
                m.getId(), m.getName(), m.getCategory(), m.getCalories(),
                m.getProteinG(), m.getCarbsG(), m.getFatG(),
                m.getServing(), m.getImageUrl(), m.getDescription(), m.getIsActive());
    }
}
