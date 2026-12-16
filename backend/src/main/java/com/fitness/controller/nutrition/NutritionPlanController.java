package com.fitness.controller.nutrition;

import com.fitness.dto.nutrition.NutritionPlanResponse;
import com.fitness.service.nutrition.NutritionPlanService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/nutrition-plans")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class NutritionPlanController {

    private final NutritionPlanService nutritionPlanService;

    // GET /api/nutrition-plans/my — client views nutrition plans custom-designed by their trainer
    @GetMapping("/my")
    public ResponseEntity<List<NutritionPlanResponse>> getMyPlans(Authentication authentication) {
        return ResponseEntity.ok(nutritionPlanService.getMyPlans(authentication.getName()));
    }
}
