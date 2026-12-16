package com.fitness.dto.nutrition;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;

/**
 * Body cho PUT /api/users/{id}/nutrition-target.
 * Accepts both field names "protein/carbs/fat" (frontend utils/nutritionCalc.toNutritionTarget)
 * and "proteinG/carbsG/fatG" (same as NutritionTargetResponse).
 */
@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class NutritionTargetRequest {

    @Size(max = 10)
    private String gender;

    @Min(value = 10, message = "Age must be at least 10")
    @Max(value = 100, message = "Age must not exceed 100")
    private Integer age;

    private BigDecimal heightCm;

    private BigDecimal weightKg;

    @Size(max = 25)
    private String activityLevel;

    @Size(max = 25)
    private String goal;

    private Integer bmr;

    private Integer tdee;

    @NotNull(message = "Target calories are required")
    @Min(value = 500, message = "Target calories must be at least 500 kcal")
    @Max(value = 6000, message = "Target calories must not exceed 6000 kcal")
    private Integer targetCalories;

    @NotNull(message = "Protein is required")
    @Min(value = 0, message = "Protein must not be negative")
    @JsonAlias("protein")
    private Integer proteinG;

    @NotNull(message = "Carbs are required")
    @Min(value = 0, message = "Carbs must not be negative")
    @JsonAlias("carbs")
    private Integer carbsG;

    @NotNull(message = "Fat is required")
    @Min(value = 0, message = "Fat must not be negative")
    @JsonAlias("fat")
    private Integer fatG;

    @Min(value = 0, message = "Water intake must not be negative")
    private Integer waterMl;

    @Size(max = 2000, message = "Advice must be at most 2000 characters")
    private String recommendation;
}
