package com.fitness.dto.nutrition;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NutritionPlanResponse {
    private Long id;
    private Long clientId;
    private String clientName;
    private Long trainerId;
    private String trainerName;
    private String title;
    private String goal;
    private String status;
    private Integer totalCalories;
    private LocalDateTime createdAt;
    private List<NutritionPlanItemResponse> items;
}
