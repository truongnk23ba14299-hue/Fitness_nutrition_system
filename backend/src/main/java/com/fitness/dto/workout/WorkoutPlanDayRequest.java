package com.fitness.dto.workout;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class WorkoutPlanDayRequest {
    @NotNull(message = "dayIndex is required (1-7)")
    @Min(value = 1, message = "dayIndex must be between 1 and 7")
    @Max(value = 7, message = "dayIndex must be between 1 and 7")
    private Integer dayIndex;

    private String title;
    private String focus;

    @Valid
    private List<WorkoutPlanExerciseRequest> exercises = new ArrayList<>();
}