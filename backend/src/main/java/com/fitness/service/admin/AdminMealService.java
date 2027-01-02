package com.fitness.service.admin;

import com.fitness.dto.admin.AdminMealRequest;
import com.fitness.dto.admin.AdminMealResponse;
import com.fitness.exception.ResourceNotFoundException;
import com.fitness.model.MealLibraryItem;
import com.fitness.repository.MealLibraryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AdminMealService {

    private static final List<String> CATEGORIES = List.of("Breakfast", "Lunch", "Dinner", "Snack");
    private static final Set<String> SORT_FIELDS = Set.of("id", "name", "category", "calories");

    private final MealLibraryRepository mealLibraryRepository;

    /** isActive = null returns both active and inactive meals. */
    @Transactional(readOnly = true)
    public List<AdminMealResponse> getMeals(String keyword, String category, Boolean isActive,
                                            String sortBy, String sortDir) {
        if (!SORT_FIELDS.contains(sortBy)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid sort field: " + sortBy);
        }
        Sort.Direction direction = Sort.Direction.fromOptionalString(sortDir)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Invalid sort direction: " + sortDir));
        List<Boolean> statuses = isActive == null ? List.of(true, false) : List.of(isActive);
        return mealLibraryRepository
                .searchForAdmin(trimToEmpty(keyword), trimToEmpty(category), statuses,
                        Sort.by(direction, sortBy).and(Sort.by("id")))
                .stream()
                .map(AdminMealResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminMealResponse getMeal(Long id) {
        return AdminMealResponse.fromEntity(findOrThrow(id));
    }

    @Transactional
    public AdminMealResponse create(AdminMealRequest request) {
        MealLibraryItem meal = new MealLibraryItem();
        applyRequest(meal, request);
        return AdminMealResponse.fromEntity(mealLibraryRepository.save(meal));
    }

    @Transactional
    public AdminMealResponse update(Long id, AdminMealRequest request) {
        MealLibraryItem meal = findOrThrow(id);
        applyRequest(meal, request);
        return AdminMealResponse.fromEntity(mealLibraryRepository.save(meal));
    }

    @Transactional
    public AdminMealResponse updateStatus(Long id, boolean isActive) {
        MealLibraryItem meal = findOrThrow(id);
        meal.setIsActive(isActive);
        return AdminMealResponse.fromEntity(mealLibraryRepository.save(meal));
    }

    private MealLibraryItem findOrThrow(Long id) {
        return mealLibraryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Meal not found with id: " + id));
    }

    private void applyRequest(MealLibraryItem meal, AdminMealRequest request) {
        String category = CATEGORIES.stream()
                .filter(c -> c.equalsIgnoreCase(request.category().trim()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Category must be one of: " + String.join(", ", CATEGORIES)));
        meal.setName(request.name().trim());
        meal.setCategory(category);
        meal.setCalories(request.calories());
        meal.setProteinG(request.proteinG());
        meal.setCarbsG(request.carbsG());
        meal.setFatG(request.fatG());
        meal.setServing(trimToNull(request.serving()));
        meal.setImageUrl(trimToNull(request.imageUrl()));
        meal.setDescription(trimToNull(request.description()));
    }

    private static String trimToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
