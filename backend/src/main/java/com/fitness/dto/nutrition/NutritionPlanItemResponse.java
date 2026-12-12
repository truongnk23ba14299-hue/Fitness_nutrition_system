package com.fitness.dto.nutrition;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NutritionPlanItemResponse {
    private Long id;
    private String mealSlot;
    private Long mealId;
    private String name;       // tên món thư viện hoặc customName
    private String customName;
    private Integer calories;
    private BigDecimal proteinG;
    private BigDecimal carbsG;
    private BigDecimal fatG;
    private String serving;
    private String imageUrl;
    private Integer sortOrder;
}
