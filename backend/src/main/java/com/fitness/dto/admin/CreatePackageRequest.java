package com.fitness.dto.admin;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Data;
import java.math.BigDecimal;

@Data
public class CreatePackageRequest {
    @NotBlank(message = "Package title cannot be blank")
    private String title;

    private String description;

    @NotNull(message = "Package price cannot be null")
    @PositiveOrZero(message = "Invalid package price")
    private BigDecimal price;

    @NotNull(message = "Package duration cannot be null")
    @Min(value = 0, message = "Invalid package duration")
    private Integer durationMonths;

    private Integer durationDays;
    private Integer ptSessions;
    private String imageUrl;
    private String benefits;
    private String scheduleDetails;
    private String trainerInfo;
    private Boolean isActive;
}