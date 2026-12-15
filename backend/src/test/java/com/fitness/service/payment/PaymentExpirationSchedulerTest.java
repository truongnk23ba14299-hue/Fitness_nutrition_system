package com.fitness.service.payment;

import com.fitness.model.Payment;
import com.fitness.repository.PaymentRepository;
import com.fitness.service.scheduler.PaymentExpirationScheduler;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentExpirationSchedulerTest {

    @Mock private PaymentRepository paymentRepository;
    @Mock private SePayPaymentService sePayPaymentService;

    @InjectMocks
    private PaymentExpirationScheduler scheduler;

    @Test
    @DisplayName("PAY-33: expires only overdue PENDING transactions returned by repository")
    void expireOverduePayments_expiresOnlyOverdue() {
        Payment p1 = Payment.builder().id(1L).paymentCode("FLPKG1").status("PENDING").build();
        Payment p2 = Payment.builder().id(2L).paymentCode("FLORD2").status("PENDING").build();

        when(paymentRepository.findByStatusAndExpiresAtBefore(eq("PENDING"), any(LocalDateTime.class)))
                .thenReturn(List.of(p1, p2));

        scheduler.expireOverduePayments();

        verify(sePayPaymentService).expireSinglePayment(p1);
        verify(sePayPaymentService).expireSinglePayment(p2);
        verify(sePayPaymentService, times(2)).expireSinglePayment(any());
    }

    @Test
    @DisplayName("PAY-34: when one transaction throws, remaining transactions are still processed")
    void expireOverduePayments_oneFails_othersContinue() {
        Payment p1 = Payment.builder().id(1L).paymentCode("FLPKG1").status("PENDING").build();
        Payment p2 = Payment.builder().id(2L).paymentCode("FLORD2").status("PENDING").build();

        when(paymentRepository.findByStatusAndExpiresAtBefore(eq("PENDING"), any(LocalDateTime.class)))
                .thenReturn(List.of(p1, p2));
        doThrow(new RuntimeException("Lock timeout")).when(sePayPaymentService).expireSinglePayment(p1);

        assertThatCode(() -> scheduler.expireOverduePayments()).doesNotThrowAnyException();

        verify(sePayPaymentService).expireSinglePayment(p1);
        verify(sePayPaymentService).expireSinglePayment(p2);
    }

    @Test
    @DisplayName("PAY-35: no overdue transactions -> does not call expireSinglePayment")
    void expireOverduePayments_none_noop() {
        when(paymentRepository.findByStatusAndExpiresAtBefore(eq("PENDING"), any(LocalDateTime.class)))
                .thenReturn(List.of());

        scheduler.expireOverduePayments();

        verifyNoInteractions(sePayPaymentService);
    }
}
