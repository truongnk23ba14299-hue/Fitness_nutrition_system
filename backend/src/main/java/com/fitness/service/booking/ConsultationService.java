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

    // GET /api/consultations/my-trainers — trainers the client can message for consultation
    @Transactional(readOnly = true)
    public List<ConsultationTrainerResponse> getMyTrainers(String email) {
        User currentUser = userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unable to identify the current user"));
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

    // GET /api/consultations/unread-summary — unread counts & last message per conversation
    @Transactional(readOnly = true)
    public List<ConsultationSummaryResponse> getUnreadSummary(String email) {
        User currentUser = userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unable to identify the current user"));
        String role = normalizeRole(currentUser.getRole());

        if ("ROLE_TRAINER".equals(role)) {
            Trainer trainer = trainerRepository.findByUser_Id(currentUser.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                            "This account has no trainer profile"));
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

    // GET /api/consultations/{clientId}/messages — read the conversation & mark the other side's messages as read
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

    // POST /api/consultations/{clientId}/messages — send a consultation message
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

        // Avoid notification spam if the recipient already has an unread CONSULTATION notification for this conversation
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
                .title("New consultation message from " + senderName)
                .message(preview)
                .link(link)
                .build());
    }

    private Conversation resolveConversation(String email, Long clientId, Long trainerId) {
        User currentUser = userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unable to identify the current user"));
        String role = normalizeRole(currentUser.getRole());

        if ("ROLE_CLIENT".equals(role)) {
            if (!currentUser.getId().equals(clientId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only view your own consultation conversations");
            }
            Trainer trainer;
            if (trainerId != null) {
                trainer = trainerRepository.findById(trainerId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                                "Trainer not found with id = " + trainerId));
                if (!trainerRelationshipService.isManagedClient(trainer.getId(), clientId)) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This trainer is not assigned to you");
                }
            } else {
                trainer = trainerRelationshipService.findDefaultTrainerForClient(clientId)
                        .orElseThrow(() -> {
                            String msg = trainerRelationshipService.hasPendingPtBooking(clientId)
                                    ? "Your PT booking request is pending confirmation. Once the PT or receptionist approves it, you can send consultation messages here."
                                    : "You do not have an assigned trainer for nutrition consultation yet";
                            return new ResponseStatusException(HttpStatus.NOT_FOUND, msg);
                        });
            }
            return new Conversation(currentUser, trainer, CLIENT);
        }

        if ("ROLE_TRAINER".equals(role)) {
            Trainer trainer = trainerRepository.findByUser_Id(currentUser.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                            "This account has no trainer profile"));
            User client = userRepository.findById(clientId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Client not found with id = " + clientId));
            if (!trainerRelationshipService.isManagedClient(trainer.getId(), clientId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This client is not assigned to you");
            }
            return new Conversation(client, trainer, TRAINER);
        }

        if ("ROLE_ADMIN".equals(role)) {
            User client = userRepository.findById(clientId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Client not found with id = " + clientId));
            Trainer trainer;
            if (trainerId != null) {
                trainer = trainerRepository.findById(trainerId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                                "Trainer not found with id = " + trainerId));
            } else {
                trainer = trainerRelationshipService.findDefaultTrainerForClient(clientId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                                "No assigned trainer to view/send nutrition consultation"));
            }
            return new Conversation(client, trainer, CLIENT);
        }

        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only clients and trainers can use the consultation channel");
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
