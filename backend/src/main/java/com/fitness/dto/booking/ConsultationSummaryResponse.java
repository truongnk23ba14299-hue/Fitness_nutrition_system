package com.fitness.dto.booking;

import java.time.LocalDateTime;

public record ConsultationSummaryResponse(
        Long clientId,
        Long trainerId,
        long unreadCount,
        String lastMessage,
        LocalDateTime lastMessageAt,
        String lastSenderRole
) {}
