package com.fitness.service;

import com.fitness.dto.ConsultationMessageRequest;
import com.fitness.dto.ConsultationMessageResponse;
import com.fitness.dto.ConsultationSummaryResponse;
import com.fitness.model.ConsultationMessage;
import com.fitness.model.Notification;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.ConsultationMessageRepository;
import com.fitness.repository.NotificationRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ConsultationServiceTest {

    @Mock private ConsultationMessageRepository messageRepository;
    @Mock private UserRepository userRepository;
    @Mock private TrainerRepository trainerRepository;
    @Mock private TrainerRelationshipService trainerRelationshipService;
    @Mock private NotificationRepository notificationRepository;

    @InjectMocks
    private ConsultationService consultationService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static User user(Long id, String fullName, String role) {
        return User.builder()
                .id(id)
                .fullName(fullName)
                .role(role)
                .build();
    }

    private static Trainer trainer(Long id, User user) {
        return Trainer.builder()
                .id(id)
                .user(user)
                .fullName(user != null ? user.getFullName() : "HLV")
                .build();
    }

    private static ConsultationMessageRequest request(String content, Long trainerId) {
        ConsultationMessageRequest r = new ConsultationMessageRequest();
        r.setContent(content);
        r.setTrainerId(trainerId);
        return r;
    }

    private static ConsultationMessage message(User client, Trainer trainer, String senderRole,
                                               LocalDateTime readAt, String content) {
        return ConsultationMessage.builder()
                .client(client)
                .trainer(trainer)
                .senderRole(senderRole)
                .content(content)
                .readAt(readAt)
                .createdAt(LocalDateTime.now())
                .build();
    }

    // ===============================================================
    // sendMessage
    // ===============================================================
    @Test
    @DisplayName("CNS-01 sendMessage_notRelated_403")
    void sendMessage_notRelated_403() {
        User client = user(1L, "Học viên Bình", "ROLE_CLIENT");
        Trainer trainer = trainer(10L, user(2L, "HLV An", "ROLE_TRAINER"));

        when(userRepository.findByLoginId("client@fit.vn")).thenReturn(Optional.of(client));
        when(trainerRepository.findById(10L)).thenReturn(Optional.of(trainer));
        when(trainerRelationshipService.isManagedClient(10L, 1L)).thenReturn(false);

        ConsultationMessageRequest req = request("Cho em hỏi về dinh dưỡng", 10L);

        assertThatThrownBy(() -> consultationService.sendMessage("client@fit.vn", 1L, req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("HLV này không phụ trách bạn");
        verify(messageRepository, never()).saveAndFlush(any(ConsultationMessage.class));
        verify(notificationRepository, never()).save(any(Notification.class));
    }

}
