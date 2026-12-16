package com.fitness.controller.booking;

import com.fitness.dto.booking.ConsultationMessageRequest;
import com.fitness.dto.booking.ConsultationMessageResponse;
import com.fitness.dto.booking.ConsultationSummaryResponse;
import com.fitness.dto.booking.ConsultationTrainerResponse;
import com.fitness.service.booking.ConsultationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/consultations")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class ConsultationController {

    private final ConsultationService consultationService;

    // GET /api/consultations/my-trainers — trainers currently assigned to the client for consultation messaging
    @GetMapping("/my-trainers")
    public ResponseEntity<List<ConsultationTrainerResponse>> getMyTrainers(Authentication authentication) {
        return ResponseEntity.ok(consultationService.getMyTrainers(authentication.getName()));
    }

    // GET /api/consultations/unread-summary — unread message count & last message per conversation
    @GetMapping("/unread-summary")
    public ResponseEntity<List<ConsultationSummaryResponse>> getUnreadSummary(Authentication authentication) {
        return ResponseEntity.ok(consultationService.getUnreadSummary(authentication.getName()));
    }

    // GET /api/consultations/{clientId}/messages?trainerId= — read nutrition consultation messages
    @GetMapping("/{clientId}/messages")
    public ResponseEntity<List<ConsultationMessageResponse>> getMessages(
            Authentication authentication,
            @PathVariable Long clientId,
            @RequestParam(required = false) Long trainerId
    ) {
        return ResponseEntity.ok(consultationService.getMessages(authentication.getName(), clientId, trainerId));
    }

    // POST /api/consultations/{clientId}/messages — send a two-way consultation message
    @PostMapping("/{clientId}/messages")
    public ResponseEntity<ConsultationMessageResponse> sendMessage(
            Authentication authentication,
            @PathVariable Long clientId,
            @Valid @RequestBody ConsultationMessageRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(consultationService.sendMessage(authentication.getName(), clientId, request));
    }
}
