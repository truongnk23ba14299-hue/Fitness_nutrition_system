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

    @NotNull(message = "Vui lòng chọn học viên (clientId)")
    private Long clientId;

    @NotBlank(message = "Tên thực đơn không được để trống")
    @Size(max = 150, message = "Tên thực đơn tối đa 150 ký tự")
    private String title;

    @Size(max = 30, message = "Mục tiêu tối đa 30 ký tự")
    private String goal;

    private String status; // ACTIVE (mặc định) | DRAFT | ARCHIVED

    @NotEmpty(message = "Thực đơn phải có ít nhất 1 món")
    @Valid
    private List<NutritionPlanItemRequest> items;
}
