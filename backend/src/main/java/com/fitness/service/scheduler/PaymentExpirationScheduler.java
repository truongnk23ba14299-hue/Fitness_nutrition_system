package com.fitness.service.scheduler;

import com.fitness.model.Payment;
import com.fitness.repository.PaymentRepository;
import com.fitness.service.payment.SePayPaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class PaymentExpirationScheduler {

    private final PaymentRepository paymentRepository;
    private final SePayPaymentService sePayPaymentService;

    /**
     * Runs every 60 seconds: finds overdue PENDING QR payments and cancels them while restoring stock/voucher.
     */
    @Scheduled(fixedDelay = 60_000)
    public void expireOverduePayments() {
        List<Payment> overdueList = paymentRepository.findByStatusAndExpiresAtBefore("PENDING", LocalDateTime.now());
        if (overdueList.isEmpty()) {
            return;
        }

        log.info("[PaymentScheduler] Found {} overdue QR payment(s), processing...", overdueList.size());
        for (Payment payment : overdueList) {
            try {
                sePayPaymentService.expireSinglePayment(payment);
            } catch (Exception ex) {
                log.error("[PaymentScheduler] Error expiring payment {}: {}", payment.getPaymentCode(), ex.getMessage());
            }
        }
    }
}