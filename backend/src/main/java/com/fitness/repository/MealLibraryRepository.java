package com.fitness.repository;

import com.fitness.model.MealLibraryItem;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MealLibraryRepository extends JpaRepository<MealLibraryItem, Long> {

    List<MealLibraryItem> findByIsActiveTrueOrderByCategoryAscNameAsc();

    List<MealLibraryItem> findByIsActiveTrueAndCategoryIgnoreCaseOrderByNameAsc(String category);

    // Admin list: an empty keyword or category means "no filter"
    @Query("SELECT m FROM MealLibraryItem m WHERE " +
           "(:keyword = '' OR LOCATE(LOWER(:keyword), LOWER(m.name)) > 0) AND " +
           "(:category = '' OR LOWER(m.category) = LOWER(:category)) AND " +
           "m.isActive IN :statuses")
    List<MealLibraryItem> searchForAdmin(@Param("keyword") String keyword,
                                         @Param("category") String category,
                                         @Param("statuses") List<Boolean> statuses,
                                         Sort sort);
}
