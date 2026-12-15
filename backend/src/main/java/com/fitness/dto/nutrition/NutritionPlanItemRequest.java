package com.fitness.dto.nutrition;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;


@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class NutritionPlanItemRequest {

    @NotBlank(message = "Meal slot (mealSlot) is required")
    @Size(max = 20, message = "Meal slot must be at most 20 characters")
    private String mealSlot; 

    private Long mealId;

    @Size(max = 150, message = "Meal name must be at most 150 characters")
    private String customName;

    @Min(value = 0, message = "Calories must not be negative")
    private Integer calories;

    @Min(value = 0, message = "Sort order must not be negative")
    private Integer sortOrder;
}
