package com.fitness.repository;

import com.fitness.model.SampleMenu;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SampleMenuRepository extends JpaRepository<SampleMenu, Long> {

    @EntityGraph(attributePaths = {"items", "items.meal"})
    List<SampleMenu> findAllByOrderByIdDesc();

    @EntityGraph(attributePaths = {"items", "items.meal"})
    Optional<SampleMenu> findWithItemsById(Long id);
}
