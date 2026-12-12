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
 * Chấp nhận cả tên trường "protein/carbs/fat" (frontend utils/nutritionCalc.toNutritionTarget)
 * lẫn "proteinG/carbsG/fatG" (giống NutritionTargetResponse).
 */
@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class NutritionTargetRequest {

    @Size(max = 10)
    private String gender;

    @Min(value = 10, message = "Tuổi phải từ 10 trở lên")
    @Max(value = 100, message = "Tuổi không được vượt quá 100")
    private Integer age;

    private BigDecimal heightCm;

    private BigDecimal weightKg;

    @Size(max = 25)
    private String activityLevel;

    @Size(max = 25)
    private String goal;

    private Integer bmr;

    private Integer tdee;

    @NotNull(message = "Calo mục tiêu không được để trống")
    @Min(value = 500, message = "Calo mục tiêu phải từ 500 kcal trở lên")
    @Max(value = 6000, message = "Calo mục tiêu không được vượt quá 6000 kcal")
    private Integer targetCalories;

    @NotNull(message = "Protein không được để trống")
    @Min(value = 0, message = "Protein không được âm")
    @JsonAlias("protein")
    private Integer proteinG;

    @NotNull(message = "Carbs không được để trống")
    @Min(value = 0, message = "Carbs không được âm")
    @JsonAlias("carbs")
    private Integer carbsG;

    @NotNull(message = "Fat không được để trống")
    @Min(value = 0, message = "Fat không được âm")
    @JsonAlias("fat")
    private Integer fatG;

    @Min(value = 0, message = "Lượng nước không được âm")
    private Integer waterMl;

    @Size(max = 2000, message = "Lời khuyên tối đa 2000 ký tự")
    private String recommendation;
}
