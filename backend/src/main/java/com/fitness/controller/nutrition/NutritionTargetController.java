package com.fitness.controller.nutrition;

import com.fitness.dto.nutrition.NutritionTargetRequest;
import com.fitness.dto.nutrition.NutritionTargetResponse;
import jakarta.validation.Valid;
import com.fitness.model.User;
import com.fitness.repository.UserRepository;
import com.fitness.service.nutrition.NutritionTargetService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class NutritionTargetController {

    private final NutritionTargetService nutritionTargetService;
    private final UserRepository userRepository;

    @GetMapping("/{id}/nutrition-target")
    @PreAuthorize("hasAnyRole('CLIENT', 'TRAINER', 'ADMIN')")
    public ResponseEntity<NutritionTargetResponse> getNutritionTarget(
            @PathVariable Long id,
            Authentication authentication) {

        Long currentUserId = resolveUserId(authentication);
        String currentRole = resolveRole(authentication);

        return ResponseEntity.ok(
                nutritionTargetService.getNutritionTarget(id, currentUserId, currentRole)
        );
    }

    // PUT /api/users/{id}/nutrition-target — account owner or the client's assigned trainer (ADMIN also allowed)
    @PutMapping("/{id}/nutrition-target")
    @PreAuthorize("hasAnyRole('CLIENT', 'TRAINER', 'ADMIN')")
    public ResponseEntity<NutritionTargetResponse> updateNutritionTarget(
            @PathVariable Long id,
            @Valid @RequestBody NutritionTargetRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(
                nutritionTargetService.upsertNutritionTarget(id, authentication.getName(), request)
        );
    }

    private Long resolveUserId(Authentication authentication) {
        if (authentication == null) {
            return null;
        }
        String name = authentication.getName();
        if (name == null || name.isBlank()) {
            return null;
        }
        // JWT subject is an email or phone number (e.g. "0912345678") -> must not be parsed as a numeric id
        return userRepository.findByLoginId(name)
                .map(User::getId)
                .orElse(null);
    }

    private String resolveRole(Authentication authentication) {
        if (authentication == null || authentication.getAuthorities() == null || authentication.getAuthorities().isEmpty()) {
            return "";
        }
        return authentication.getAuthorities().iterator().next().getAuthority();
    }
}