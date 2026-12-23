package com.fitness.service.nutrition;

import com.fitness.dto.nutrition.NutritionTargetRequest;
import com.fitness.dto.nutrition.NutritionTargetResponse;
import com.fitness.model.NutritionTarget;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.NutritionTargetRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import com.fitness.service.booking.TrainerRelationshipService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class NutritionTargetService {

    private final NutritionTargetRepository nutritionTargetRepository;
    private final UserRepository userRepository;
    private final TrainerRepository trainerRepository;
    private final TrainerRelationshipService trainerRelationshipService;

    /**
     * GET /api/users/{id}/nutrition-target
     * Allowed for: the account owner, the client's assigned trainer, ADMIN
     */
    @Transactional(readOnly = true)
    public NutritionTargetResponse getNutritionTarget(Long targetUserId, Long currentUserId, String currentRole) {
        validateAccess(targetUserId, currentUserId, currentRole);

        NutritionTarget target = nutritionTargetRepository.findByUserId(targetUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No nutrition target found for user id: " + targetUserId));

        return toResponse(target);
    }

    /**
     * PUT /api/users/{id}/nutrition-target
     * - Account owner sets it  -> source = SELF, clears set_by_trainer_id
     * - Client's assigned trainer -> source = TRAINER, set_by_trainer_id = current trainer
     * - ADMIN may update (source stays SELF)
     */
    @Transactional
    public NutritionTargetResponse upsertNutritionTarget(Long targetUserId, String currentEmail, NutritionTargetRequest request) {
        User currentUser = userRepository.findByLoginId(currentEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unable to identify the current user"));

        User targetUser = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "User not found with id: " + targetUserId));

        String role = normalizeRole(currentUser.getRole());
        boolean isOwner = currentUser.getId().equals(targetUserId);
        Trainer settingTrainer = null;

        if (!isOwner) {
            if ("ROLE_TRAINER".equals(role)) {
                settingTrainer = requireManagingTrainer(currentUser.getId(), targetUserId);
            } else if (!"ROLE_ADMIN".equals(role)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "You do not have permission to update this user's nutrition target");
            }
        }

        NutritionTarget target = nutritionTargetRepository.findByUserId(targetUserId)
                .orElseGet(() -> NutritionTarget.builder().user(targetUser).build());

        // Body metrics / BMR / TDEE: keep existing values if the request omits them
        // (e.g. a trainer only adjusts macros without re-running the BMR calculator)
        if (request.getGender() != null) target.setGender(upper(request.getGender()));
        if (request.getAge() != null) target.setAge(request.getAge());
        if (request.getHeightCm() != null) target.setHeightCm(request.getHeightCm());
        if (request.getWeightKg() != null) target.setWeightKg(request.getWeightKg());
        if (request.getActivityLevel() != null) target.setActivityLevel(upper(request.getActivityLevel()));
        if (request.getGoal() != null) target.setGoal(upper(request.getGoal()));
        if (request.getBmr() != null) target.setBmr(request.getBmr());
        if (request.getTdee() != null) target.setTdee(request.getTdee());
        if (request.getWaterMl() != null) target.setWaterMl(request.getWaterMl());

        // Calorie & macro targets: required, always overwritten
        target.setTargetCalories(request.getTargetCalories());
        target.setProteinG(request.getProteinG());
        target.setCarbsG(request.getCarbsG());
        target.setFatG(request.getFatG());
        target.setRecommendation(trimToNull(request.getRecommendation()));

        if (settingTrainer != null) {
            target.setSource("TRAINER");
            target.setSetByTrainer(settingTrainer);
        } else {
            target.setSource("SELF");
            target.setSetByTrainer(null);
        }

        return toResponse(nutritionTargetRepository.saveAndFlush(target));
    }

    private void validateAccess(Long targetUserId, Long currentUserId, String currentRole) {
        boolean isOwner = currentUserId != null && currentUserId.equals(targetUserId);
        boolean isTrainer = currentRole != null && currentRole.toUpperCase().contains("TRAINER");
        boolean isAdmin = currentRole != null && currentRole.toUpperCase().contains("ADMIN");

        if (isOwner || isAdmin) {
            return;
        }
        if (!isTrainer) {
            throw new AccessDeniedException("No permission to view the nutrition target of user id: " + targetUserId);
        }
        requireManagingTrainer(currentUserId, targetUserId);
    }

    // The trainer must have a profile and be assigned to this client (package or confirmed PT booking), otherwise 403
    private Trainer requireManagingTrainer(Long trainerUserId, Long clientId) {
        Trainer trainer = trainerRepository.findByUser_Id(trainerUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "This trainer account has no trainer profile"));
        if (!trainerRelationshipService.isManagedClient(trainer.getId(), clientId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "This client is not assigned to you");
        }
        return trainer;
    }

    private static String normalizeRole(String role) {
        if (role == null || role.isBlank()) return "ROLE_CLIENT";
        String upper = role.trim().toUpperCase(Locale.ROOT);
        return upper.startsWith("ROLE_") ? upper : "ROLE_" + upper;
    }

    private static String upper(String value) {
        String v = trimToNull(value);
        return v == null ? null : v.toUpperCase(Locale.ROOT);
    }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String v = value.trim();
        return v.isEmpty() ? null : v;
    }

    public NutritionTargetResponse toResponse(NutritionTarget target) {
        Long trainerId = target.getSetByTrainer() != null ? target.getSetByTrainer().getId() : null;

        return NutritionTargetResponse.builder()
                .userId(target.getUserId())
                .gender(target.getGender())
                .age(target.getAge())
                .heightCm(target.getHeightCm())
                .weightKg(target.getWeightKg())
                .activityLevel(target.getActivityLevel())
                .goal(target.getGoal())
                .bmr(target.getBmr())
                .tdee(target.getTdee())
                .targetCalories(target.getTargetCalories())
                .proteinG(target.getProteinG())
                .carbsG(target.getCarbsG())
                .fatG(target.getFatG())
                .waterMl(target.getWaterMl())
                .recommendation(target.getRecommendation())
                .source(target.getSource())
                .setByTrainerId(trainerId)
                .updatedAt(target.getUpdatedAt())
                .build();
    }
}
