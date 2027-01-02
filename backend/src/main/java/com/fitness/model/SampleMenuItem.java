package com.fitness.model;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "sample_menu_items")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SampleMenuItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "menu_id", nullable = false)
    private SampleMenu menu;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "meal_id", nullable = false)
    private MealLibraryItem meal;

    @Column(name = "meal_slot", nullable = false, length = 20)
    private String mealSlot; // Breakfast, Morning snack, Lunch, Afternoon snack, Dinner, Evening snack

    @Column(nullable = false, precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal servings = BigDecimal.ONE;

    @Column(name = "sort_order", nullable = false)
    @Builder.Default
    private Integer sortOrder = 0;
}
