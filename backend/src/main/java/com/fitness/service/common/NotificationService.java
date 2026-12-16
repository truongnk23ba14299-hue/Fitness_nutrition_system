package com.fitness.service.common;

import com.fitness.dto.common.NotificationResponse;
import com.fitness.model.Notification;
import com.fitness.model.User;
import com.fitness.repository.NotificationRepository;
import com.fitness.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    // 1. GET /api/notifications: Get notifications of the current user
    @Transactional(readOnly = true)
    public List<NotificationResponse> getMyNotifications(String email) {
        User user = getUserByEmail(email);
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    // 2. PUT /api/notifications/{id}/read: Mark a notification as read
    @Transactional
    public NotificationResponse markAsRead(Long id, String email) {
        User user = getUserByEmail(email);
        Notification notification = notificationRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, 
                        "Notification not found or you do not have access to it!"));

        notification.setIsRead(true);
        Notification saved = notificationRepository.save(notification);
        return mapToResponse(saved);
    }

    // 3. PUT /api/notifications/read-all: Mark all as read
    @Transactional
    public int markAllAsRead(String email) {
        User user = getUserByEmail(email);
        return notificationRepository.markAllAsReadByUserId(user.getId());
    }

    // 4. DELETE /api/notifications/{id}: Delete a notification
    @Transactional
    public void deleteNotification(Long id, String email) {
        User user = getUserByEmail(email);
        Notification notification = notificationRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, 
                        "Notification not found or you do not have access to it!"));

        notificationRepository.delete(notification);
    }

    // Helper: find User by email from JWT
    private User getUserByEmail(String email) {
        return userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, 
                        "User account not found!"));
    }

    // Helper: convert Entity to DTO
    private NotificationResponse mapToResponse(Notification n) {
        return new NotificationResponse(
                n.getId(),
                n.getType(),
                n.getSeverity(),
                n.getTitle(),
                n.getMessage(),
                n.getLink(),
                n.getIsRead(),
                n.getCreatedAt()
        );
    }
}