package com.fitness.service.booking;

import com.fitness.dto.booking.ConsultationMessageRequest;
import com.fitness.dto.booking.ConsultationMessageResponse;
import com.fitness.dto.booking.ConsultationSummaryResponse;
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

    @Test
    @DisplayName("CNS-02 sendMessage_valid_createsSingleUnreadNotification")
    void sendMessage_valid_createsSingleUnreadNotification() {
        User client = user(1L, "Học viên Bình", "ROLE_CLIENT");
        User trainerUser = user(2L, "HLV An", "ROLE_TRAINER");
        Trainer trainer = trainer(10L, trainerUser);

        when(userRepository.findByLoginId("client@fit.vn")).thenReturn(Optional.of(client));
        when(trainerRepository.findById(10L)).thenReturn(Optional.of(trainer));
        when(trainerRelationshipService.isManagedClient(10L, 1L)).thenReturn(true);
        when(messageRepository.saveAndFlush(any(ConsultationMessage.class))).thenAnswer(inv -> {
            ConsultationMessage m = inv.getArgument(0);
            m.setId(100L);
            return m;
        });
        // Lần đầu chưa có thông báo chưa đọc; các lần sau đã tồn tại → không tạo thêm
        when(notificationRepository.existsByUserIdAndTypeAndLinkAndIsReadFalse(
                2L, "CONSULTATION", "/trainer/consultations?client=1"))
                .thenReturn(false, true, true);

        consultationService.sendMessage("client@fit.vn", 1L, request("Tin 1", 10L));
        consultationService.sendMessage("client@fit.vn", 1L, request("Tin 2", 10L));
        consultationService.sendMessage("client@fit.vn", 1L, request("Tin 3", 10L));

        verify(messageRepository, times(3)).saveAndFlush(any(ConsultationMessage.class));
        // Gửi 3 tin liên tiếp → chỉ 1 thông báo chưa đọc cho đúng hội thoại
        verify(notificationRepository, times(1)).save(any(Notification.class));
    }

    // ===============================================================
    // getMessages
    // ===============================================================
    @Test
    @DisplayName("CNS-03 getMessages_marksAsRead")
    void getMessages_marksAsRead() {
        User client = user(1L, "Học viên Bình", "ROLE_CLIENT");
        Trainer trainer = trainer(10L, user(2L, "HLV An", "ROLE_TRAINER"));
        ConsultationMessage msg = message(client, trainer, "TRAINER", null, "Bạn nên ăn nhiều protein");

        when(userRepository.findByLoginId("client@fit.vn")).thenReturn(Optional.of(client));
        when(trainerRepository.findById(10L)).thenReturn(Optional.of(trainer));
        when(trainerRelationshipService.isManagedClient(10L, 1L)).thenReturn(true);
        when(messageRepository.markReadFromSender(eq(1L), eq(10L), eq("TRAINER"), any(LocalDateTime.class)))
                .thenReturn(1);
        when(messageRepository.findByClient_IdAndTrainer_IdOrderByCreatedAtAscIdAsc(1L, 10L))
                .thenReturn(List.of(msg));

        List<ConsultationMessageResponse> result = consultationService.getMessages("client@fit.vn", 1L, 10L);

        // Học viên đọc → đánh dấu đã đọc các tin do HLV (phía bên kia) gửi
        verify(messageRepository).markReadFromSender(eq(1L), eq(10L), eq("TRAINER"), any(LocalDateTime.class));
        assertThat(result).hasSize(1);
        assertThat(result.get(0).getContent()).isEqualTo("Bạn nên ăn nhiều protein");
    }

    // ===============================================================
    // getUnreadSummary
    // ===============================================================
    @Test
    @DisplayName("CNS-04 getUnreadSummary_countsPerTrainer")
    void getUnreadSummary_countsPerTrainer() {
        User client = user(1L, "Học viên Bình", "ROLE_CLIENT");
        Trainer trainer10 = trainer(10L, user(2L, "HLV An", "ROLE_TRAINER"));
        Trainer trainer20 = trainer(20L, user(3L, "HLV Bảo", "ROLE_TRAINER"));

        when(userRepository.findByLoginId("client@fit.vn")).thenReturn(Optional.of(client));
        when(messageRepository.findByClient_IdOrderByCreatedAtDescIdDesc(1L)).thenReturn(List.of(
                message(client, trainer10, "TRAINER", null, "Tin 1 từ HLV An"),
                message(client, trainer10, "TRAINER", null, "Tin 2 từ HLV An"),
                message(client, trainer10, "TRAINER", LocalDateTime.now(), "HLV An đã đọc"),
                message(client, trainer10, "CLIENT", null, "Học viên tự gửi"),
                message(client, trainer20, "TRAINER", null, "Tin từ HLV Bảo")
        ));

        List<ConsultationSummaryResponse> result = consultationService.getUnreadSummary("client@fit.vn");

        assertThat(result).hasSize(2);
        assertThat(result).filteredOn(s -> s.trainerId().equals(10L))
                .singleElement()
                .satisfies(s -> assertThat(s.unreadCount()).isEqualTo(2L));
        assertThat(result).filteredOn(s -> s.trainerId().equals(20L))
                .singleElement()
                .satisfies(s -> assertThat(s.unreadCount()).isEqualTo(1L));
    }
}
