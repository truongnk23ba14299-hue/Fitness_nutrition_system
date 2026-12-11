package com.fitness.service.booking;

import com.fitness.dto.booking.ConsultationMessageRequest;
import com.fitness.dto.booking.ConsultationMessageResponse;
import com.fitness.dto.booking.ConsultationSummaryResponse;
import com.fitness.dto.booking.ConsultationTrainerResponse;
import com.fitness.model.ConsultationMessage;
import com.fitness.model.Notification;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.ConsultationMessageRepository;
import com.fitness.repository.NotificationRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Kênh tư vấn dinh dưỡng 2 chiều giữa HỌC VIÊN và HLV phụ trách.
 * Một cuộc hội thoại được xác định bởi cặp (clientId, trainerId).
 */
@Service
@RequiredArgsConstructor
public class ConsultationService {

    private static final String CLIENT = "CLIENT";
    private static final String TRAINER = "TRAINER";

    private final ConsultationMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final TrainerRepository trainerRepository;
    private final TrainerRelationshipService trainerRelationshipService;
    private final NotificationRepository notificationRepository;

    // GET /api/consultations/my-trainers — danh sách HLV mà học viên có thể nhắn tin tư vấn
    @Transactional(readOnly = true)
    public List<ConsultationTrainerResponse> getMyTrainers(String email) {
        User currentUser = userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Không xác định được người dùng"));
        return trainerRelationshipService.findAssignedTrainersForClient(currentUser.getId())
                .stream()
                .map(assigned -> new ConsultationTrainerResponse(
                        assigned.trainer().getId(),
                        assigned.trainer().getFullName(),
                        assigned.trainer().getSpecialty(),
                        assigned.trainer().getAvatarUrl(),
                        assigned.relationType()
                ))
                .toList();
    }

    // GET /api/consultations/unread-summary — thống kê tin chưa đọc & tin cuối từng cuộc hội thoại
    @Transactional(readOnly = true)
    public List<ConsultationSummaryResponse> getUnreadSummary(String email) {
        User currentUser = userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Không xác định được người dùng"));
        String role = normalizeRole(currentUser.getRole());

        if ("ROLE_TRAINER".equals(role)) {
            Trainer trainer = trainerRepository.findByUser_Id(currentUser.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                            "Tài khoản chưa có hồ sơ huấn luyện viên"));
            List<ConsultationMessage> messages =
                    messageRepository.findByTrainer_IdOrderByCreatedAtDescIdDesc(trainer.getId());
            return buildSummaryList(messages, true);
        }

        if ("ROLE_CLIENT".equals(role)) {
            List<ConsultationMessage> messages =
                    messageRepository.findByClient_IdOrderByCreatedAtDescIdDesc(currentUser.getId());
            return buildSummaryList(messages, false);
        }

        return List.of();
    }

    private List<ConsultationSummaryResponse> buildSummaryList(List<ConsultationMessage> messages, boolean groupByClient) {
        Map<Long, SummaryAcc> map = new LinkedHashMap<>();
        String expectedUnreadSender = groupByClient ? CLIENT : TRAINER;

        for (ConsultationMessage m : messages) {
            if (m.getClient() == null || m.getTrainer() == null) continue;
            Long key = groupByClient ? m.getClient().getId() : m.getTrainer().getId();
            SummaryAcc acc = map.get(key);
            if (acc == null) {
                acc = new SummaryAcc(
                        m.getClient().getId(),
                        m.getTrainer().getId(),
                        m.getContent(),
                        m.getCreatedAt(),
                        m.getSenderRole()
                );
                map.put(key, acc);
            }
            if (expectedUnreadSender.equals(m.getSenderRole()) && m.getReadAt() == null) {
                acc.unreadCount++;
            }
        }

        return map.values().stream()
                .map(a -> new ConsultationSummaryResponse(
                        a.clientId, a.trainerId, a.unreadCount, a.lastMessage, a.lastMessageAt, a.lastSenderRole))
                .toList();
    }

    private static final class SummaryAcc {
        final Long clientId;
        final Long trainerId;
        final String lastMessage;
        final LocalDateTime lastMessageAt;
        final String lastSenderRole;
        long unreadCount = 0L;

        SummaryAcc(Long clientId, Long trainerId, String lastMessage, LocalDateTime lastMessageAt, String lastSenderRole) {
            this.clientId = clientId;
            this.trainerId = trainerId;
            this.lastMessage = lastMessage;
            this.lastMessageAt = lastMessageAt;
            this.lastSenderRole = lastSenderRole;
        }
    }

    // GET /api/consultations/{clientId}/messages — đọc hội thoại & đánh dấu đã đọc tin của phía bên kia
    @Transactional
    public List<ConsultationMessageResponse> getMessages(String email, Long clientId, Long trainerId) {
        Conversation conv = resolveConversation(email, clientId, trainerId);

        String otherSide = CLIENT.equals(conv.senderRole()) ? TRAINER : CLIENT;
        messageRepository.markReadFromSender(conv.client().getId(), conv.trainer().getId(), otherSide, LocalDateTime.now());

        return messageRepository
                .findByClient_IdAndTrainer_IdOrderByCreatedAtAscIdAsc(conv.client().getId(), conv.trainer().getId())
                .stream()
                .map(m -> toResponse(m, conv.senderRole()))
                .toList();
    }

    // POST /api/consultations/{clientId}/messages — gửi tin nhắn tư vấn
    @Transactional
    public ConsultationMessageResponse sendMessage(String email, Long clientId, ConsultationMessageRequest request) {
        Conversation conv = resolveConversation(email, clientId, request.getTrainerId());

        ConsultationMessage message = ConsultationMessage.builder()
                .client(conv.client())
                .trainer(conv.trainer())
                .senderRole(conv.senderRole())
                .content(request.getContent().trim())
                .build();

        ConsultationMessage saved = messageRepository.saveAndFlush(message);
        notifyRecipientOnNewMessage(conv, saved);
        return toResponse(saved, conv.senderRole());
    }

    private void notifyRecipientOnNewMessage(Conversation conv, ConsultationMessage saved) {
        User recipient;
        String senderName;
        String link;

        if (CLIENT.equals(conv.senderRole())) {
            recipient = conv.trainer().getUser();
            senderName = conv.client().getFullName();
            link = "/trainer/consultations?client=" + conv.client().getId();
        } else {
            recipient = conv.client();
            senderName = conv.trainer().getFullName();
            link = "/client/consultation";
        }

        if (recipient == null) return;

        // Tránh spam thông báo nếu người nhận đã có thông báo CONSULTATION chưa đọc cho đúng cuộc hội thoại này
        if (notificationRepository.existsByUserIdAndTypeAndLinkAndIsReadFalse(recipient.getId(), "CONSULTATION", link)) {
            return;
        }

        String preview = saved.getContent() != null && saved.getContent().length() > 120
                ? saved.getContent().substring(0, 117) + "..."
                : saved.getContent();

        notificationRepository.save(Notification.builder()
                .user(recipient)
                .type("CONSULTATION")
                .severity("INFO")
                .title("Tin nhắn tư vấn mới từ " + senderName)
                .message(preview)
                .link(link)
                .build());
    }

    private Conversation resolveConversation(String email, Long clientId, Long trainerId) {
        User currentUser = userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Không xác định được người dùng"));
        String role = normalizeRole(currentUser.getRole());

        if ("ROLE_CLIENT".equals(role)) {
            if (!currentUser.getId().equals(clientId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn chỉ được xem hội thoại tư vấn của chính mình");
            }
            Trainer trainer;
            if (trainerId != null) {
                trainer = trainerRepository.findById(trainerId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                                "Không tìm thấy HLV với id = " + trainerId));
                if (!trainerRelationshipService.isManagedClient(trainer.getId(), clientId)) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "HLV này không phụ trách bạn");
                }
            } else {
                trainer = trainerRelationshipService.findDefaultTrainerForClient(clientId)
                        .orElseThrow(() -> {
                            String msg = trainerRelationshipService.hasPendingPtBooking(clientId)
                                    ? "Yêu cầu đặt PT của bạn đang chờ xác nhận. Sau khi PT hoặc lễ tân duyệt, bạn có thể nhắn tin tư vấn tại đây."
                                    : "Bạn chưa có HLV phụ trách để nhận tư vấn dinh dưỡng";
                            return new ResponseStatusException(HttpStatus.NOT_FOUND, msg);
                        });
            }
            return new Conversation(currentUser, trainer, CLIENT);
        }

        if ("ROLE_TRAINER".equals(role)) {
            Trainer trainer = trainerRepository.findByUser_Id(currentUser.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                            "Tài khoản chưa có hồ sơ huấn luyện viên"));
            User client = userRepository.findById(clientId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Không tìm thấy học viên với id = " + clientId));
            if (!trainerRelationshipService.isManagedClient(trainer.getId(), clientId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Học viên này không thuộc danh sách bạn phụ trách");
            }
            return new Conversation(client, trainer, TRAINER);
        }

        if ("ROLE_ADMIN".equals(role)) {
            User client = userRepository.findById(clientId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Không tìm thấy học viên với id = " + clientId));
            Trainer trainer;
            if (trainerId != null) {
                trainer = trainerRepository.findById(trainerId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                                "Không tìm thấy HLV với id = " + trainerId));
            } else {
                trainer = trainerRelationshipService.findDefaultTrainerForClient(clientId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                                "Chưa có HLV phụ trách để xem/gửi tư vấn dinh dưỡng"));
            }
            return new Conversation(client, trainer, CLIENT);
        }

        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ học viên và HLV được dùng kênh tư vấn");
    }

    private ConsultationMessageResponse toResponse(ConsultationMessage m, String viewerRole) {
        boolean fromClient = CLIENT.equals(m.getSenderRole());
        return ConsultationMessageResponse.builder()
                .id(m.getId())
                .clientId(m.getClient().getId())
                .clientName(m.getClient().getFullName())
                .trainerId(m.getTrainer().getId())
                .trainerName(m.getTrainer().getFullName())
                .senderRole(m.getSenderRole())
                .senderName(fromClient ? m.getClient().getFullName() : m.getTrainer().getFullName())
                .content(m.getContent())
                .mine(viewerRole.equals(m.getSenderRole()))
                .createdAt(m.getCreatedAt())
                .readAt(m.getReadAt())
                .build();
    }

    private static String normalizeRole(String role) {
        if (role == null || role.isBlank()) return "ROLE_CLIENT";
        String upper = role.trim().toUpperCase(Locale.ROOT);
        return upper.startsWith("ROLE_") ? upper : "ROLE_" + upper;
    }

    private record Conversation(User client, Trainer trainer, String senderRole) {}
}
