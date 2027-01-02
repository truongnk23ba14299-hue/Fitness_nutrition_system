package com.fitness.dto.nutrition;

import com.fitness.model.MealLibraryItem;
import com.fitness.model.SampleMenu;
import com.fitness.model.SampleMenuItem;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

public record SampleMenuResponse(
        Long id,
        String title,
        String description,
        String goal,
        String status,
        Integer totalCalories,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        List<Item> items
) {
    /** calories and macros are already multiplied by servings. */
    public record Item(
            Long id,
            Long mealId,
            String name,
            String mealSlot,
            BigDecimal servings,
            String serving,
            Integer calories,
            BigDecimal proteinG,
            BigDecimal carbsG,
            BigDecimal fatG,
            String imageUrl,
            Boolean mealActive
    ) {}

    public static SampleMenuResponse fromEntity(SampleMenu menu) {
        List<Item> items = menu.getItems().stream()
                .sorted(Comparator.comparing(SampleMenuItem::getSortOrder))
                .map(SampleMenuResponse::toItem)
                .toList();
        int total = items.stream().mapToInt(Item::calories).sum();
        return new SampleMenuResponse(
                menu.getId(), menu.getTitle(), menu.getDescription(), menu.getGoal(), menu.getStatus(),
                total, menu.getCreatedAt(), menu.getUpdatedAt(), items);
    }

    private static Item toItem(SampleMenuItem item) {
        MealLibraryItem meal = item.getMeal();
        BigDecimal servings = item.getServings();
        int calories = BigDecimal.valueOf(meal.getCalories()).multiply(servings)
                .setScale(0, RoundingMode.HALF_UP).intValue();
        return new Item(
                item.getId(), meal.getId(), meal.getName(), item.getMealSlot(), servings, meal.getServing(),
                calories,
                scale(meal.getProteinG(), servings), scale(meal.getCarbsG(), servings), scale(meal.getFatG(), servings),
                meal.getImageUrl(), meal.getIsActive());
    }

    private static BigDecimal scale(BigDecimal value, BigDecimal servings) {
        return value == null ? null : value.multiply(servings).setScale(1, RoundingMode.HALF_UP);
    }
}
