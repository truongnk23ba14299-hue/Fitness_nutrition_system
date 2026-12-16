package com.fitness.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Check;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "workout_plan_days", uniqueConstraints = {
        @UniqueConstraint(name = "uk_plan_day", columnNames = {"plan_id", "day_index"})
})
@Check(constraints = "day_index BETWEEN 1 AND 7")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WorkoutPlanDay {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "plan_id", nullable = false)
    private WorkoutPlan workoutPlan;

    @Column(name = "day_index", nullable = false)
    private Integer dayIndex; // 1 to 7 (Monday to Sunday)

    @Column(length = 100)
    private String title; // e.g. Session 1 - Chest & Triceps

    @Column(length = 100)
    private String focus; // Focus muscle group

    @OneToMany(mappedBy = "workoutPlanDay", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<WorkoutPlanExercise> exercises = new ArrayList<>();
}