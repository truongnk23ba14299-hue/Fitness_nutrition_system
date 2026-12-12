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

    @Transactional(readOnly = true)
    public NutritionTargetResponse getNutritionTarget(Long targetUserId, Long currentUserId, String currentRole) {
        validateAccess(targetUserId, currentUserId, currentRole);

        NutritionTarget target = nutritionTargetRepository.findByUserId(targetUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Chưa có mục tiêu dinh dưỡng cho user id: " + targetUserId));

        return toResponse(target);
    }

    /**
     * PUT /api/users/{id}/nutrition-target
     * - Chủ tài khoản tự đặt  -> source = SELF, xóa set_by_trainer_id
     * - HLV phụ trách học viên -> source = TRAINER, set_by_trainer_id = HLV hiện tại
     * - ADMIN được phép cập nhật (giữ nguyên nguồn SELF)
     */
    @Transactional
    public NutritionTargetResponse upsertNutritionTarget(Long targetUserId, String currentEmail, NutritionTargetRequest request) {
        User currentUser = userRepository.findByLoginId(currentEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Không xác định được người dùng"));

        User targetUser = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy người dùng với id: " + targetUserId));

        String role = normalizeRole(currentUser.getRole());
        boolean isOwner = currentUser.getId().equals(targetUserId);
        Trainer settingTrainer = null;

        if (!isOwner) {
            if ("ROLE_TRAINER".equals(role)) {
                settingTrainer = trainerRepository.findByUser_Id(currentUser.getId())
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                                "Tài khoản HLV chưa có hồ sơ huấn luyện viên"));
                if (!trainerRelationshipService.isManagedClient(settingTrainer.getId(), targetUserId)) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                            "Học viên này không thuộc danh sách bạn phụ trách");
                }
            } else if (!"ROLE_ADMIN".equals(role)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Bạn không có quyền cập nhật mục tiêu dinh dưỡng của người dùng này");
            }
        }

        NutritionTarget target = nutritionTargetRepository.findByUserId(targetUserId)
                .orElseGet(() -> NutritionTarget.builder().user(targetUser).build());

        // Chỉ số cơ thể / BMR / TDEE: giữ giá trị cũ nếu request không gửi
        // (VD: HLV chỉ chỉnh macro mà không chạy lại máy tính BMR)
        if (request.getGender() != null) target.setGender(upper(request.getGender()));
        if (request.getAge() != null) target.setAge(request.getAge());
        if (request.getHeightCm() != null) target.setHeightCm(request.getHeightCm());
        if (request.getWeightKg() != null) target.setWeightKg(request.getWeightKg());
        if (request.getActivityLevel() != null) target.setActivityLevel(upper(request.getActivityLevel()));
        if (request.getGoal() != null) target.setGoal(upper(request.getGoal()));
        if (request.getBmr() != null) target.setBmr(request.getBmr());
        if (request.getTdee() != null) target.setTdee(request.getTdee());
        if (request.getWaterMl() != null) target.setWaterMl(request.getWaterMl());

        // Mục tiêu calo & macro: bắt buộc, luôn ghi đè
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

        if (!isOwner && !isTrainer && !isAdmin) {
            throw new AccessDeniedException("Không có quyền xem mục tiêu dinh dưỡng của user id: " + targetUserId);
        }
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
