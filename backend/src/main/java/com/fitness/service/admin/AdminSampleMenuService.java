package com.fitness.service.admin;

import com.fitness.dto.admin.SampleMenuRequest;
import com.fitness.dto.nutrition.SampleMenuResponse;
import com.fitness.exception.ResourceNotFoundException;
import com.fitness.model.MealLibraryItem;
import com.fitness.model.SampleMenu;
import com.fitness.model.SampleMenuItem;
import com.fitness.repository.MealLibraryRepository;
import com.fitness.repository.SampleMenuRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminSampleMenuService {

    private static final Set<String> STATUSES = Set.of("DRAFT", "PUBLISHED");
    private static final Set<String> GOALS = Set.of("FAT_LOSS", "MAINTAIN", "MUSCLE_GAIN");
    private static final Set<String> MEAL_SLOTS = Set.of(
            "Breakfast", "Morning snack", "Lunch", "Afternoon snack", "Dinner", "Evening snack");

    private final SampleMenuRepository sampleMenuRepository;
    private final MealLibraryRepository mealLibraryRepository;

    @Transactional(readOnly = true)
    public List<SampleMenuResponse> getMenus() {
        return sampleMenuRepository.findAllByOrderByIdDesc().stream()
                .map(SampleMenuResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public SampleMenuResponse getMenu(Long id) {
        return SampleMenuResponse.fromEntity(findOrThrow(id));
    }

    @Transactional
    public SampleMenuResponse create(SampleMenuRequest request) {
        SampleMenu menu = new SampleMenu();
        applyRequest(menu, request);
        return SampleMenuResponse.fromEntity(sampleMenuRepository.saveAndFlush(menu));
    }

    @Transactional
    public SampleMenuResponse update(Long id, SampleMenuRequest request) {
        SampleMenu menu = findOrThrow(id);
        applyRequest(menu, request);
        return SampleMenuResponse.fromEntity(sampleMenuRepository.saveAndFlush(menu));
    }

    @Transactional
    public SampleMenuResponse updateStatus(Long id, String status) {
        SampleMenu menu = findOrThrow(id);
        menu.setStatus(normalizeStatus(status));
        return SampleMenuResponse.fromEntity(sampleMenuRepository.saveAndFlush(menu));
    }

    @Transactional
    public void delete(Long id) {
        sampleMenuRepository.delete(findOrThrow(id));
    }

    private SampleMenu findOrThrow(Long id) {
        return sampleMenuRepository.findWithItemsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sample menu not found with id: " + id));
    }

    private void applyRequest(SampleMenu menu, SampleMenuRequest request) {
        // A meal that was deactivated later may stay in the menus that already use it
        Set<Long> existingMealIds = menu.getItems().stream()
                .map(item -> item.getMeal().getId())
                .collect(Collectors.toSet());

        List<SampleMenuItem> items = new ArrayList<>();
        for (SampleMenuRequest.Item item : request.items()) {
            items.add(buildItem(menu, item, items.size(), existingMealIds));
        }

        menu.setTitle(request.title().trim());
        menu.setDescription(isBlank(request.description()) ? null : request.description().trim());
        menu.setGoal(normalizeGoal(request.goal()));
        // Status is optional: a new menu stays DRAFT, an existing menu keeps its status
        if (!isBlank(request.status())) {
            menu.setStatus(normalizeStatus(request.status()));
        }
        menu.getItems().clear();
        menu.getItems().addAll(items);
    }

    private SampleMenuItem buildItem(SampleMenu menu, SampleMenuRequest.Item request, int index, Set<Long> existingMealIds) {
        String slot = request.mealSlot().trim();
        if (!MEAL_SLOTS.contains(slot)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid meal slot: " + slot);
        }
        MealLibraryItem meal = mealLibraryRepository.findById(request.mealId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Meal not found with id: " + request.mealId()));
        if (!Boolean.TRUE.equals(meal.getIsActive()) && !existingMealIds.contains(meal.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Meal \"" + meal.getName() + "\" is inactive and cannot be added to a menu");
        }
        return SampleMenuItem.builder()
                .menu(menu)
                .meal(meal)
                .mealSlot(slot)
                .servings(request.servings() == null ? BigDecimal.ONE : request.servings())
                .sortOrder(index)
                .build();
    }

    private static String normalizeStatus(String value) {
        String status = value.trim().toUpperCase(Locale.ROOT);
        if (!STATUSES.contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status must be DRAFT or PUBLISHED");
        }
        return status;
    }

    private static String normalizeGoal(String value) {
        if (isBlank(value)) return null;
        String goal = value.trim().toUpperCase(Locale.ROOT);
        if (!GOALS.contains(goal)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid goal: " + value);
        }
        return goal;
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
