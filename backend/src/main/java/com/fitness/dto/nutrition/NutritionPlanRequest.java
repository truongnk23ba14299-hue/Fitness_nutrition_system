package com.fitness.dto.nutrition;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class NutritionPlanRequest {

    @NotNull(message = "Please select a client (clientId)")
    private Long clientId;

    @NotBlank(message = "Meal plan title is required")
    @Size(max = 150, message = "Meal plan title must be at most 150 characters")
    private String title;

    @Size(max = 30, message = "Goal must be at most 30 characters")
    private String goal;

    private String status; 

    @NotEmpty(message = "Meal plan must have at least 1 item")
    @Valid
    private List<NutritionPlanItemRequest> items;
}
