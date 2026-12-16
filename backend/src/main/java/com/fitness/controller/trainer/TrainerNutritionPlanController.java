package com.fitness.controller.trainer;

import com.fitness.dto.nutrition.NutritionPlanRequest;
import com.fitness.dto.nutrition.NutritionPlanResponse;
import com.fitness.service.nutrition.NutritionPlanService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/trainer/nutrition-plans")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class TrainerNutritionPlanController {

    private final NutritionPlanService nutritionPlanService;

    // POST /api/trainer/nutrition-plans — trainer creates and assigns a meal plan to a client
    @PostMapping
    public ResponseEntity<NutritionPlanResponse> createPlan(
            Authentication authentication,
            @Valid @RequestBody NutritionPlanRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(nutritionPlanService.createPlan(authentication.getName(), request));
    }
}
