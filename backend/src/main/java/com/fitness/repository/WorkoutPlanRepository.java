package com.fitness.repository;

import com.fitness.model.WorkoutPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WorkoutPlanRepository extends JpaRepository<WorkoutPlan, Long> {
    List<WorkoutPlan> findByClient_IdOrderByCreatedAtDescIdDesc(Long clientId);

    List<WorkoutPlan> findByClient_IdAndTrainer_IdOrderByCreatedAtDescIdDesc(Long clientId, Long trainerId);

    @Query("SELECT COUNT(e) > 0 FROM WorkoutPlanExercise e WHERE e.equipment.id = :equipmentId")
    boolean existsExerciseByEquipmentId(@Param("equipmentId") Long equipmentId);
}