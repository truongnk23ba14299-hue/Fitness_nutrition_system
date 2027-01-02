package com.fitness.controller.admin;

import com.fitness.dto.admin.AdminMealRequest;
import com.fitness.dto.admin.AdminMealResponse;
import com.fitness.dto.admin.UpdateMealStatusRequest;
import com.fitness.service.admin.AdminMealService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/meals")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminMealController {

    private final AdminMealService adminMealService;

    // GET /api/admin/meals?keyword=chicken&category=Lunch&isActive=true&sortBy=calories&sortDir=desc
    @GetMapping
    public ResponseEntity<List<AdminMealResponse>> getMeals(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Boolean isActive,
            @RequestParam(defaultValue = "name") String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir) {
        return ResponseEntity.ok(adminMealService.getMeals(keyword, category, isActive, sortBy, sortDir));
    }

    @GetMapping("/{id}")
    public ResponseEntity<AdminMealResponse> getMeal(@PathVariable Long id) {
        return ResponseEntity.ok(adminMealService.getMeal(id));
    }

    @PostMapping
    public ResponseEntity<AdminMealResponse> createMeal(@Valid @RequestBody AdminMealRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminMealService.create(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AdminMealResponse> updateMeal(
            @PathVariable Long id, @Valid @RequestBody AdminMealRequest request) {
        return ResponseEntity.ok(adminMealService.update(id, request));
    }

    // Activate / deactivate. Meals are never deleted because meal plans still refer to them.
    @PutMapping("/{id}/status")
    public ResponseEntity<AdminMealResponse> updateMealStatus(
            @PathVariable Long id, @Valid @RequestBody UpdateMealStatusRequest request) {
        return ResponseEntity.ok(adminMealService.updateStatus(id, request.isActive()));
    }
}
