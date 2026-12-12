package com.fitness.controller.nutrition;

import com.fitness.dto.nutrition.MealResponse;
import com.fitness.service.nutrition.MealService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/meals")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class MealController {

    private final MealService mealService;

    // GET /api/meals?category=Bữa sáng — thư viện món ăn Eat Clean (yêu cầu đăng nhập)
    @GetMapping
    public ResponseEntity<List<MealResponse>> getMeals(@RequestParam(required = false) String category) {
        return ResponseEntity.ok(mealService.getMeals(category));
    }
}
