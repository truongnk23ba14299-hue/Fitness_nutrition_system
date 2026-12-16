package com.fitness.dto.booking;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ConsultationMessageResponse {
    private Long id;
    private Long clientId;
    private String clientName;
    private Long trainerId;
    private String trainerName;
    private String senderRole; 
    private String senderName;
    private String content;
    private boolean mine;     
    private LocalDateTime createdAt;
    private LocalDateTime readAt;
}
