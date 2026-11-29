package com.fitness.repository;

import com.fitness.model.MealLibraryItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MealLibraryRepository extends JpaRepository<MealLibraryItem, Long> {

    List<MealLibraryItem> findByIsActiveTrueOrderByCategoryAscNameAsc();

    List<MealLibraryItem> findByIsActiveTrueAndCategoryIgnoreCaseOrderByNameAsc(String category);
}
