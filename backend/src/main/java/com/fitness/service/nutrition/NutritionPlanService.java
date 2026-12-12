package com.fitness.service.nutrition;

import com.fitness.dto.nutrition.NutritionPlanItemRequest;
import com.fitness.dto.nutrition.NutritionPlanItemResponse;
import com.fitness.dto.nutrition.NutritionPlanRequest;
import com.fitness.dto.nutrition.NutritionPlanResponse;
import com.fitness.model.*;
import com.fitness.repository.*;
import com.fitness.service.booking.TrainerRelationshipService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class NutritionPlanService {

    private static final Set<String> ALLOWED_STATUSES = Set.of("ACTIVE", "DRAFT", "ARCHIVED");

    private final NutritionPlanRepository nutritionPlanRepository;
    private final MealLibraryRepository mealLibraryRepository;
    private final UserRepository userRepository;
    private final TrainerRepository trainerRepository;
    private final TrainerRelationshipService trainerRelationshipService;
    private final NotificationRepository notificationRepository;

    // GET /api/nutrition-plans/my — học viên xem thực đơn HLV giao (mới nhất trước)
    @Transactional(readOnly = true)
    public List<NutritionPlanResponse> getMyPlans(String email) {
        User client = getUser(email);
        return nutritionPlanRepository.findByClient_IdOrderByCreatedAtDescIdDesc(client.getId())
                .stream()
                .filter(p -> !"DRAFT".equalsIgnoreCase(p.getStatus()))
                .map(this::toResponse)
                .toList();
    }

    // POST /api/trainer/nutrition-plans — HLV tạo & giao thực đơn cho học viên mình phụ trách
    @Transactional
    public NutritionPlanResponse createPlan(String trainerEmail, NutritionPlanRequest request) {
        User trainerUser = getUser(trainerEmail);
        Trainer trainer = trainerRepository.findByUser_Id(trainerUser.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Tài khoản chưa có hồ sơ huấn luyện viên"));

        User client = userRepository.findById(request.getClientId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy học viên với id = " + request.getClientId()));

        if (!trainerRelationshipService.isManagedClient(trainer.getId(), client.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Học viên này không thuộc danh sách bạn phụ trách");
        }

        String status = normalizeStatus(request.getStatus());

        // Chỉ giữ 1 thực đơn ACTIVE do HLV này giao cho học viên: lưu trữ các thực đơn cũ
        if ("ACTIVE".equals(status)) {
            nutritionPlanRepository.findByClient_IdOrderByCreatedAtDescIdDesc(client.getId()).stream()
                    .filter(p -> "ACTIVE".equalsIgnoreCase(p.getStatus()))
                    .filter(p -> p.getTrainer() != null && trainer.getId().equals(p.getTrainer().getId()))
                    .forEach(p -> p.setStatus("ARCHIVED"));
        }

        NutritionPlan plan = NutritionPlan.builder()
                .client(client)
                .trainer(trainer)
                .title(request.getTitle().trim())
                .goal(upperOrNull(request.getGoal()))
                .status(status)
                .build();

        List<NutritionPlanItemRequest> items = request.getItems();
        for (int i = 0; i < items.size(); i++) {
            plan.getItems().add(buildItem(plan, items.get(i), i));
        }

        NutritionPlan saved = nutritionPlanRepository.saveAndFlush(plan);

        if ("ACTIVE".equals(status)) {
            notificationRepository.save(Notification.builder()
                    .user(client)
                    .type("SYSTEM")
                    .title("Thực đơn dinh dưỡng mới")
                    .message("HLV " + trainer.getFullName() + " vừa giao cho bạn thực đơn \"" + saved.getTitle() + "\".")
                    .link("/client/nutrition-plan")
                    .build());
        }

        return toResponse(saved);
    }

    private NutritionPlanItem buildItem(NutritionPlan plan, NutritionPlanItemRequest req, int index) {
        MealLibraryItem meal = null;
        if (req.getMealId() != null) {
            meal = mealLibraryRepository.findById(req.getMealId())
                    .filter(m -> !Boolean.FALSE.equals(m.getIsActive()))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Không tìm thấy món ăn trong thư viện với id = " + req.getMealId()));
        }

        String customName = req.getCustomName() == null ? null : req.getCustomName().trim();
        if (customName != null && customName.isEmpty()) customName = null;

        if (meal == null && customName == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Món thứ " + (index + 1) + ": cần chọn món từ thư viện (mealId) hoặc nhập tên món (customName)");
        }

        Integer calories = req.getCalories() != null ? req.getCalories() : (meal != null ? meal.getCalories() : null);

        return NutritionPlanItem.builder()
                .plan(plan)
                .mealSlot(req.getMealSlot().trim())
                .meal(meal)
                .customName(customName)
                .calories(calories)
                .sortOrder(req.getSortOrder() != null ? req.getSortOrder() : index)
                .build();
    }

    private NutritionPlanResponse toResponse(NutritionPlan plan) {
        List<NutritionPlanItemResponse> items = plan.getItems().stream()
                .sorted(Comparator.comparing(NutritionPlanItem::getSortOrder, Comparator.nullsLast(Integer::compareTo))
                        .thenComparing(NutritionPlanItem::getId, Comparator.nullsLast(Long::compareTo)))
                .map(this::toItemResponse)
                .toList();

        int totalCalories = items.stream()
                .map(NutritionPlanItemResponse::getCalories)
                .filter(Objects::nonNull)
                .mapToInt(Integer::intValue)
                .sum();

        Trainer trainer = plan.getTrainer();
        return NutritionPlanResponse.builder()
                .id(plan.getId())
                .clientId(plan.getClient().getId())
                .clientName(plan.getClient().getFullName())
                .trainerId(trainer != null ? trainer.getId() : null)
                .trainerName(trainer != null ? trainer.getFullName() : null)
                .title(plan.getTitle())
                .goal(plan.getGoal())
                .status(plan.getStatus())
                .totalCalories(totalCalories)
                .createdAt(plan.getCreatedAt())
                .items(items)
                .build();
    }

    private NutritionPlanItemResponse toItemResponse(NutritionPlanItem item) {
        MealLibraryItem meal = item.getMeal();
        return NutritionPlanItemResponse.builder()
                .id(item.getId())
                .mealSlot(item.getMealSlot())
                .mealId(meal != null ? meal.getId() : null)
                .name(item.getCustomName() != null ? item.getCustomName() : (meal != null ? meal.getName() : null))
                .customName(item.getCustomName())
                .calories(item.getCalories())
                .proteinG(meal != null ? meal.getProteinG() : null)
                .carbsG(meal != null ? meal.getCarbsG() : null)
                .fatG(meal != null ? meal.getFatG() : null)
                .serving(meal != null ? meal.getServing() : null)
                .imageUrl(meal != null ? meal.getImageUrl() : null)
                .sortOrder(item.getSortOrder())
                .build();
    }

    private User getUser(String email) {
        return userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Không xác định được người dùng"));
    }

    private static String normalizeStatus(String status) {
        if (status == null || status.isBlank()) return "ACTIVE";
        String s = status.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_STATUSES.contains(s)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Trạng thái không hợp lệ: " + status + " (chỉ nhận ACTIVE, DRAFT, ARCHIVED)");
        }
        return s;
    }

    private static String upperOrNull(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim().toUpperCase(Locale.ROOT);
    }
}
