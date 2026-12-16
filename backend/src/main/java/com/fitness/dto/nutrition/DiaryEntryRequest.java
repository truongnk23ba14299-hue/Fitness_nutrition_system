package com.fitness.dto.nutrition;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

@Data
public class DiaryEntryRequest {
    private LocalDate entryDate;

    @NotBlank(message = "Entry type is required (MEAL or WORKOUT)")
    private String entryType;

    @NotBlank(message = "Title is required")
    private String title;

    @NotNull(message = "Calories is required")
    @Min(value = 0, message = "Calories must be greater than or equal to 0")
    private Integer calories;

    private String loggedTime;
}