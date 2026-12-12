package com.fitness.dto.nutrition;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Một món trong thực đơn: chọn từ thư viện (mealId) hoặc tự nhập (customName + calories).
 */
@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class NutritionPlanItemRequest {

    @NotBlank(message = "Bữa ăn (mealSlot) không được để trống")
    @Size(max = 20, message = "Tên bữa ăn tối đa 20 ký tự")
    private String mealSlot; // Sáng, Trưa, Tối, Phụ

    private Long mealId;

    @Size(max = 150, message = "Tên món tối đa 150 ký tự")
    private String customName;

    @Min(value = 0, message = "Calo không được âm")
    private Integer calories;

    @Min(value = 0, message = "Thứ tự không được âm")
    private Integer sortOrder;
}
