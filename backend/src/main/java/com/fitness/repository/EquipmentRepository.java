package com.fitness.repository;

import com.fitness.model.Equipment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface EquipmentRepository extends JpaRepository<Equipment, Long> {
    // Search / filter equipment by target muscle group (e.g. "Chest", "Cardio"...)
    List<Equipment> findByTargetMuscleContainingIgnoreCase(String targetMuscle);
}