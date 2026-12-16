package com.fitness.repository;

import com.fitness.model.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, Long> {

    // 1. Get a user's notifications (newest first)
    List<Notification> findByUserIdOrderByCreatedAtDesc(Long userId);

    // 2. Find notification by ID and UserID (security: prevent other users from reading/deleting it)
    Optional<Notification> findByIdAndUserId(Long id, Long userId);

    // 3. Mark all of a user's notifications as read
    @Modifying
    @Query("UPDATE Notification n SET n.isRead = true WHERE n.user.id = :userId AND n.isRead = false")
    int markAllAsReadByUserId(@Param("userId") Long userId);

    // 4. Count unread notifications (for the bell badge)
    long countByUserIdAndIsReadFalse(Long userId);

    boolean existsByUserIdAndTypeAndLinkAndIsReadFalse(Long userId, String type, String link);
}