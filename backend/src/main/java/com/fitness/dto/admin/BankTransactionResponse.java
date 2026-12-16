package com.fitness.dto.admin;

import com.fitness.model.BankTransaction;
import com.fitness.model.Payment;
import com.fitness.model.User;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record BankTransactionResponse(
        Long id,
        String gatewayTransactionId,
        String gatewayReferenceCode,
        BigDecimal amount,
        String content,
        String paymentCode,
        String paymentStatus,
        BigDecimal paymentAmount,
        String refType,
        Long refId,
        Long userId,
        String customerName,
        String customerPhone,
        String customerEmail,
        String status,
        String detectedStatus,
        BigDecimal refundAmount,
        boolean needsAction,
        String transactionDate,
        String note,
        String resolvedByName,
        LocalDateTime resolvedAt,
        LocalDateTime createdAt
) {
    public static BankTransactionResponse from(BankTransaction tx) {
        Payment p = tx.getPayment();
        User u = tx.getUser();
        return new BankTransactionResponse(
                tx.getId(),
                tx.getGatewayTransactionId(),
                tx.getGatewayReferenceCode(),
                tx.getAmount(),
                tx.getContent(),
                tx.getPaymentCode(),
                p != null ? p.getStatus() : null,
                p != null ? p.getAmount() : null,
                p != null ? p.getRefType() : null,
                p != null ? p.getRefId() : null,
                u != null ? u.getId() : null,
                u != null ? u.getFullName() : null,
                u != null ? u.getPhone() : null,
                u != null ? u.getEmail() : null,
                tx.getStatus(),
                tx.getDetectedStatus(),
                tx.getRefundAmount(),
                tx.needsAction(),
                tx.getTransactionDate(),
                tx.getNote(),
                tx.getResolvedBy() != null ? tx.getResolvedBy().getFullName() : null,
                tx.getResolvedAt(),
                tx.getCreatedAt()
        );
    }
}
