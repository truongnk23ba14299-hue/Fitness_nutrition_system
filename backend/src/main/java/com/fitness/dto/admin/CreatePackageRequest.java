package com.fitness.dto.admin;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Data;
import java.math.BigDecimal;

@Data
public class CreatePackageRequest {
    @NotBlank(message = "Tên gói tập không được để trống")
    private String title;

    private String description;

    @NotNull(message = "Giá gói tập không được để trống")
    @PositiveOrZero(message = "Giá gói tập không hợp lệ")
    private BigDecimal price;

    @NotNull(message = "Thời hạn gói tập không được để trống")
    @Min(value = 0, message = "Thời hạn gói tập không hợp lệ")
    private Integer durationMonths;

    private Integer durationDays;
    private Integer ptSessions;
    private String imageUrl;
    private String benefits;
    private String scheduleDetails;
    private String trainerInfo;
    private Boolean isActive;
}
