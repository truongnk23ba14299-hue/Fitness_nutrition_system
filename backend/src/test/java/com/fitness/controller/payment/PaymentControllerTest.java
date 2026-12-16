package com.fitness.controller.payment;

import com.fitness.dto.payment.SePayWebhookRequest;
import com.fitness.service.payment.PaymentService;
import com.fitness.service.payment.SePayPaymentService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;

@ExtendWith(MockitoExtension.class)
class PaymentControllerTest {

    @Mock private PaymentService paymentService;
    @Mock private SePayPaymentService sePayPaymentService;

    @InjectMocks
    private PaymentController paymentController;

    @Test
    @DisplayName("PAY-30 (unit): unique constraint violation on gatewayTransactionId -> still returns 200 with duplicate=true")
    void handleSePayWebhook_dataIntegrityViolation_returns200DuplicateTrue() {
        doThrow(new DataIntegrityViolationException("uk_bank_tx_gw_id"))
                .when(sePayPaymentService).handleSePayWebhook(eq("Apikey secret"), any());

        ResponseEntity<Map<String, Boolean>> response =
                paymentController.handleSePayWebhook("Apikey secret", new SePayWebhookRequest());

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody())
                .containsEntry("success", true)
                .containsEntry("duplicate", true);
    }
}
