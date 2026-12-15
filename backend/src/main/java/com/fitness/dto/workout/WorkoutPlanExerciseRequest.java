package com.fitness.dto.workout;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class WorkoutPlanExerciseRequest {
    private Long equipmentId;

    @NotBlank(message = "Exercise name is required")
    private String exerciseName;

    @NotNull(message = "Sets is required")
    @Min(value = 1, message = "Sets must be at least 1")
    private Integer sets;

    @NotBlank(message = "Reps is required")
    private String reps;

    private Integer restSeconds;
    private String note;
    private Integer sortOrder;
}