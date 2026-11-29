package com.fitness.repository;

import com.fitness.model.NutritionPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface NutritionPlanRepository extends JpaRepository<NutritionPlan, Long> {

    List<NutritionPlan> findByClient_IdOrderByCreatedAtDescIdDesc(Long clientId);
}
