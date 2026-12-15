package com.fitness.service.payment;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fitness.config.PaymentProperties;
import com.fitness.dto.payment.PaymentInfoResponse;
import com.fitness.dto.payment.SePayWebhookRequest;
import com.fitness.model.*;
import com.fitness.repository.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class SePayPaymentService {

    private static final Pattern PAYMENT_CODE_PATTERN = Pattern.compile("FL(ORD|PKG|POS)\\d+", Pattern.CASE_INSENSITIVE);
    private static final List<String> ALERT_ROLES = List.of("ROLE_ADMIN", "ADMIN", "ROLE_STAFF", "STAFF");

    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;
    private final PackageEnrollmentRepository enrollmentRepository;
    private final VoucherRepository voucherRepository;
    private final BankTransactionRepository bankTransactionRepository;
    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final PaymentProperties paymentProperties;
    private final ObjectMapper objectMapper;
    private final EntityManager entityManager;

    /**
     * 1. Create a VietQR payment record (shared across ORDER, ENROLLMENT, POS)
     */
    @Transactional
    public PaymentInfoResponse createVietQrPayment(User user, String refType, Long refId, BigDecimal amount, User staff) {
        String normalizedRefType = refType.toUpperCase(Locale.ROOT);
        String prefix = switch (normalizedRefType) {
            case "ORDER" -> "FLORD";
            case "ENROLLMENT" -> "FLPKG";
            case "POS" -> "FLPOS";
            default -> throw new IllegalArgumentException("Invalid reference type: " + refType);
        };

        String invoicePrefix = switch (normalizedRefType) {
            case "ORDER" -> "INV-ORD-";
            case "ENROLLMENT" -> "INV-PKG-";
            case "POS" -> "INV-POS-";
            default -> "INV-";
        };

        String paymentCode = prefix + refId;
        String invoiceNo = invoicePrefix + refId;
        PaymentProperties.Sepay sepay = paymentProperties.getSepay();
        String qrUrl = buildQrUrl(sepay.getAccountNumber(), sepay.getBankCode(), amount, paymentCode);

        Payment payment = Payment.builder()
                .invoiceNo(invoiceNo)
                .paymentCode(paymentCode)
                .user(user)
                .refType(normalizedRefType)
                .refId(refId)
                .amount(amount)
                .method("VIETQR")
                .status("PENDING")
                .qrUrl(qrUrl)
                .bankCode(sepay.getBankCode())
                .accountNumber(sepay.getAccountNumber())
                .accountName(sepay.getAccountName())
                .gateway("SEPAY")
                .staff(staff)
                .expiresAt(LocalDateTime.now().plusMinutes(paymentProperties.getQrExpireMinutes()))
                .build();

        Payment saved = paymentRepository.save(payment);
        return PaymentInfoResponse.from(saved, sepay.getBankName());
    }

    /**
     * 2. Create an immediately paid record (used for POS CASH or completed COD)
     */
    @Transactional
    public Payment createImmediatePaidPayment(User user, String refType, Long refId, BigDecimal amount, String method, User staff) {
        String normalizedRefType = refType.toUpperCase(Locale.ROOT);
        String codePrefix = switch (normalizedRefType) {
            case "ORDER" -> "FLORD";
            case "ENROLLMENT" -> "FLPKG";
            case "POS" -> "FLPOS";
            default -> "FLPAY";
        };
        String invoicePrefix = switch (normalizedRefType) {
            case "ORDER" -> "INV-ORD-";
            case "ENROLLMENT" -> "INV-PKG-";
            case "POS" -> "INV-POS-";
            default -> "INV-";
        };

        Payment payment = Payment.builder()
                .invoiceNo(invoicePrefix + refId)
                .paymentCode(codePrefix + refId)
                .user(user)
                .refType(normalizedRefType)
                .refId(refId)
                .amount(amount)
                .method(method)
                .status("PAID")
                .gateway(method)
                .staff(staff)
                .paidAt(LocalDateTime.now())
                .build();

        return paymentRepository.save(payment);
    }

    /**
     * 3. Frontend polling to check payment status (every 3 seconds)
     */
    @Transactional
    public PaymentInfoResponse getPaymentStatus(String paymentCode, User currentUser) {
        Payment payment = paymentRepository.findByPaymentCode(paymentCode.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment transaction not found: " + paymentCode));

        verifyOwnerOrStaffAdmin(payment, currentUser);

        // Expire immediately if overdue and the scheduler has not run yet
        if ("PENDING".equals(payment.getStatus())
                && payment.getExpiresAt() != null
                && payment.getExpiresAt().isBefore(LocalDateTime.now())) {
            expireSinglePayment(payment);
        }

        return PaymentInfoResponse.from(payment, paymentProperties.getSepay().getBankName());
    }

    /**
     * 4. User / Front desk manually cancels a PENDING QR transaction
     */
    @Transactional
    public PaymentInfoResponse cancelPayment(String paymentCode, User currentUser) {
        Payment payment = paymentRepository.findByPaymentCodeForUpdate(paymentCode.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment transaction not found: " + paymentCode));

        verifyOwnerOrStaffAdmin(payment, currentUser);

        if (!"PENDING".equals(payment.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only pending payments can be cancelled (current status: " + payment.getStatus() + ")");
        }

        payment.setStatus("CANCELLED");
        paymentRepository.save(payment);
        cancelSourceRecordAndRestoreResources(payment);

        return PaymentInfoResponse.from(payment, paymentProperties.getSepay().getBankName());
    }

    /**
     * 5. Receive balance change webhook from SePay.
     * - Every incoming transfer is logged in bank_transactions (including flagged ones).
     * - Deduplication is enforced via unique gateway_transaction_id in bank_transactions.
     * - Locks payment row (SELECT ... FOR UPDATE) so concurrent webhooks cannot both observe PENDING.
     * - Never throws on flagged transfers -> always returns 200 so SePay does not retry.
     */
    @Transactional
    public void handleSePayWebhook(String authorizationHeader, SePayWebhookRequest payload) {
        // 5.1. Validate API key from header: Authorization: Apikey <KEY>
        validateWebhookApiKey(authorizationHeader);

        if (payload == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Webhook payload is empty");
        }

        // 5.2. Only process incoming transfers ("in")
        if (!"in".equalsIgnoreCase(payload.getTransferType())) {
            log.info("[SePay Webhook] Ignoring non-incoming transfer: type={}", payload.getTransferType());
            return;
        }

        processIncomingTransfer(
                payload.resolvedTransactionId(),
                payload.getReferenceCode(),
                payload.resolvedAmount(),
                payload.getCode(),
                payload.getContent(),
                payload.getTransactionDate(),
                serializeQuietly(payload)
        );
    }

    /**
     * 6. Simulate successful reconciliation (dev/local testing only) — goes through the real webhook flow
     */
    @Transactional
    public PaymentInfoResponse simulatePaidForDev(String paymentCode) {
        if (!paymentProperties.isDevSimulateEnabled()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Payment simulation mode is disabled!");
        }

        String code = paymentCode.trim().toUpperCase(Locale.ROOT);
        Payment payment = paymentRepository.findByPaymentCode(code)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment transaction not found: " + paymentCode));

        if (!"PENDING".equals(payment.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Transaction is not in PENDING status");
        }

        long now = System.currentTimeMillis();
        processIncomingTransfer("DEV-" + now, "DEV-REF-" + payment.getId(), payment.getAmount(),
                code, code, LocalDateTime.now().toString(), "{\"simulated\":true}");
        Payment refreshed = paymentRepository.findByPaymentCode(code).orElse(payment);
        return PaymentInfoResponse.from(refreshed, paymentProperties.getSepay().getBankName());
    }

    /**
     * 7. Used by scheduler to expire overdue payments (locks row so it never overwrites PAID from webhook)
     */
    @Transactional
    public void expireSinglePayment(Payment payment) {
        Payment locked = lockPayment(payment);
        if (!"PENDING".equals(locked.getStatus())) return;
        locked.setStatus("EXPIRED");
        paymentRepository.save(locked);
        cancelSourceRecordAndRestoreResources(locked);
        log.info("[PaymentScheduler] Automatically expired payment {} ({} #{})",
                locked.getPaymentCode(), locked.getRefType(), locked.getRefId());
    }

    /**
     * 8. Admin reactivates a membership package for a LATE transfer instead of refunding.
     * Applies only to ENROLLMENT / POS; product orders have already restored stock and must be refunded.
     */
    @Transactional
    public void reactivateLatePayment(BankTransaction tx) {
        if (tx.getPayment() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Transaction is not linked to any payment");
        }
        Payment payment = paymentRepository.findByPaymentCodeForUpdate(tx.getPayment().getPaymentCode())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));

        if (!"ENROLLMENT".equals(payment.getRefType()) && !"POS".equals(payment.getRefType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only membership packages can be reactivated. Product orders have already restored stock; please issue a refund.");
        }
        if (!"EXPIRED".equals(payment.getStatus()) && !"CANCELLED".equals(payment.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Payment is in status " + payment.getStatus() + " and cannot be reactivated");
        }

        PackageEnrollment enrollment = enrollmentRepository.findById(payment.getRefId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Package enrollment not found"));
        if (enrollment.getStatus() != EnrollmentStatus.CANCELLED
                && enrollment.getStatus() != EnrollmentStatus.PENDING_PAYMENT) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Enrollment is in status " + enrollment.getStatus() + " and cannot be reactivated");
        }

        payment.setStatus("PAID");
        payment.setPaidAt(LocalDateTime.now());
        payment.setGatewayTransactionId(tx.getGatewayTransactionId());
        payment.setGatewayReferenceCode(tx.getGatewayReferenceCode());
        payment.setGatewayRawPayload(tx.getRawPayload());
        paymentRepository.save(payment);

        enrollment.setStatus(EnrollmentStatus.ACTIVE);
        enrollmentRepository.save(enrollment);

        if (payment.getUser() != null) {
            notify(payment.getUser(), "INFO",
                    "Membership package activated",
                    "Your transfer of " + formatVnd(tx.getAmount()) + " for code " + payment.getPaymentCode()
                            + " has been recorded. Your membership package is now active.",
                    "/client/my-packages");
        }

        if (enrollment.getVoucherCode() != null && !enrollment.getVoucherCode().isBlank()) {
            String vCode = enrollment.getVoucherCode().trim();
            voucherRepository.findByCodeIgnoreCase(vCode).ifPresent(v -> {
                int updated = voucherRepository.incrementUsedCountIfAvailable(v.getId());
                if (updated == 0) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Voucher code " + v.getCode() + " has reached its usage limit and cannot be reactivated. Please issue a refund.");
                }
            });
        }
    }

    // ==================== INCOMING TRANSFER PROCESSING ====================

    private void processIncomingTransfer(String gwTxId, String refCode, BigDecimal amount, String codeField,
                                         String contentField, String transactionDate, String rawJson) {
        // 1. Deduplicate: SePay sent the same transaction again -> skip
        if (gwTxId != null && bankTransactionRepository.findByGatewayTransactionId(gwTxId).isPresent()) {
            log.info("[SePay Webhook] Transaction {} was already recorded, skipping.", gwTxId);
            return;
        }

        BigDecimal received = amount != null ? amount : BigDecimal.ZERO;
        String paymentCode = extractPaymentCode(codeField, contentField);

        BankTransaction tx = BankTransaction.builder()
                .gatewayTransactionId(gwTxId)
                .gatewayReferenceCode(refCode)
                .amount(received)
                .content(contentField)
                .paymentCode(paymentCode)
                .transactionDate(transactionDate)
                .rawPayload(rawJson)
                .build();

        // 2. No FitLife code in transfer content -> UNMATCHED
        Optional<Payment> paymentOpt = paymentCode == null
                ? Optional.empty()
                : paymentRepository.findByPaymentCodeForUpdate(paymentCode); // row lock
        if (paymentOpt.isEmpty()) {
            setDetected(tx, BankTransaction.UNMATCHED, received);
            bankTransactionRepository.saveAndFlush(tx);
            log.warn("[SePay Webhook] Unmatched payment code: code={}, content='{}'", paymentCode, contentField);
            alertStaff(tx, null);
            return;
        }

        Payment payment = paymentOpt.get();
        tx.setPayment(payment);
        tx.setUser(payment.getUser());

        String status = payment.getStatus();
        if ("PAID".equals(status)) {
            // Already paid -> duplicate transfer
            setDetected(tx, BankTransaction.DUPLICATE, received);
        } else if (!"PENDING".equals(status)) {
            // EXPIRED / CANCELLED -> late transfer or transfer after cancellation
            setDetected(tx, BankTransaction.LATE, received);
        } else if (received.compareTo(payment.getAmount()) < 0) {
            // Underpaid: keep order PENDING, record for refund
            setDetected(tx, BankTransaction.UNDERPAID, received);
        } else {
            BigDecimal excess = received.subtract(payment.getAmount());
            boolean overpaid = excess.compareTo(BigDecimal.ZERO) > 0;
            setDetected(tx, overpaid ? BankTransaction.OVERPAID : BankTransaction.MATCHED,
                    overpaid ? excess : null);
            markPaymentAsPaidAndActivate(payment, gwTxId, refCode, rawJson);
        }

        bankTransactionRepository.saveAndFlush(tx);

        if (tx.needsAction()) {
            log.warn("[SePay Webhook] Flagged transaction {}: code={}, amount={}, payment status={}",
                    tx.getStatus(), paymentCode, received, status);
            // Alert Admin/Staff only; do not notify customer
            alertStaff(tx, payment);
        }
    }

    private static void setDetected(BankTransaction tx, String status, BigDecimal refundAmount) {
        tx.setStatus(status);
        tx.setDetectedStatus(status);
        tx.setRefundAmount(refundAmount);
    }

    private void alertStaff(BankTransaction tx, Payment payment) {
        String code = tx.getPaymentCode() != null ? tx.getPaymentCode() : "(no code)";
        User customer = payment != null ? payment.getUser() : null;
        String who = customer == null ? "unknown"
                : customer.getFullName() + (customer.getPhone() != null ? " (" + customer.getPhone() + ")" : "");
        String title = "Transaction requires reconciliation: " + tx.getStatus();
        String message = "Received " + formatVnd(tx.getAmount()) + " - code " + code + " - customer: " + who
                + ". Excess/pending amount: " + formatVnd(tx.getRefundAmount()) + ".";
        for (User staff : userRepository.findByRoleIn(ALERT_ROLES)) {
            boolean isAdmin = staff.getRole() != null && staff.getRole().toUpperCase(Locale.ROOT).contains("ADMIN");
            notify(staff, "URGENT", title, message, isAdmin ? "/admin/reconciliation" : null);
        }
    }

    private void notify(User user, String severity, String title, String message, String link) {
        notificationRepository.save(Notification.builder()
                .user(user)
                .type("PAYMENT")
                .severity(severity)
                .title(title.length() > 200 ? title.substring(0, 200) : title)
                .message(message)
                .link(link)
                .build());
    }

    // ==================== INTERNAL HELPERS ====================

    private Payment lockPayment(Payment payment) {
        if (entityManager.contains(payment)) {
            entityManager.refresh(payment, LockModeType.PESSIMISTIC_WRITE);
            return payment;
        }
        Payment locked = entityManager.find(Payment.class, payment.getId(), LockModeType.PESSIMISTIC_WRITE);
        return locked != null ? locked : payment;
    }

    private void markPaymentAsPaidAndActivate(Payment payment, String gwTxId, String refCode, String rawJson) {
        payment.setStatus("PAID");
        payment.setPaidAt(LocalDateTime.now());
        payment.setGatewayTransactionId(gwTxId);
        payment.setGatewayReferenceCode(refCode);
        payment.setGatewayRawPayload(rawJson);
        paymentRepository.save(payment);

        if ("ORDER".equals(payment.getRefType()) && payment.getRefId() != null) {
            orderRepository.findById(payment.getRefId()).ifPresent(order -> {
                order.setPaymentStatus(Order.PaymentStatus.PAID);
                if (order.getOrderStatus() == Order.OrderStatus.PENDING) {
                    order.confirm();
                }
                orderRepository.save(order);
            });
        } else if (("ENROLLMENT".equals(payment.getRefType()) || "POS".equals(payment.getRefType()))
                && payment.getRefId() != null) {
            enrollmentRepository.findById(payment.getRefId()).ifPresent(enrollment -> {
                if (enrollment.getStatus() == EnrollmentStatus.PENDING_PAYMENT) {
                    enrollment.setStatus(EnrollmentStatus.ACTIVE);
                    enrollmentRepository.save(enrollment);
                }
            });
        }

        log.info("[SePay] Confirmed PAID & activated {} #{} (code={})",
                payment.getRefType(), payment.getRefId(), payment.getPaymentCode());
    }

    private void cancelSourceRecordAndRestoreResources(Payment payment) {
        if ("ORDER".equals(payment.getRefType()) && payment.getRefId() != null) {
            orderRepository.findById(payment.getRefId()).ifPresent(order -> {
                if (order.getOrderStatus() == Order.OrderStatus.PENDING) {
                    order.cancel(); // Automatically restores product stock
                    order.setPaymentStatus(Order.PaymentStatus.UNPAID);
                    orderRepository.save(order);
                    restoreVoucherUsage(order.getVoucherCode());
                }
            });
        } else if (("ENROLLMENT".equals(payment.getRefType()) || "POS".equals(payment.getRefType()))
                && payment.getRefId() != null) {
            enrollmentRepository.findById(payment.getRefId()).ifPresent(enrollment -> {
                if (enrollment.getStatus() == EnrollmentStatus.PENDING_PAYMENT) {
                    enrollment.setStatus(EnrollmentStatus.CANCELLED);
                    enrollmentRepository.save(enrollment);
                    restoreVoucherUsage(enrollment.getVoucherCode());
                }
            });
        }
    }

    private void restoreVoucherUsage(String voucherCode) {
        if (voucherCode == null || voucherCode.isBlank()) return;
        voucherRepository.decrementUsedCount(voucherCode.trim());
    }

    private void validateWebhookApiKey(String authHeader) {
        String expectedKey = paymentProperties.getSepay().getWebhookApiKey();
        if (expectedKey == null || expectedKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "SePay Webhook API Key is not configured");
        }
        if (authHeader == null || authHeader.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Missing Authorization Apikey header");
        }

        String trimmed = authHeader.trim();
        String providedKey = trimmed.toLowerCase(Locale.ROOT).startsWith("apikey ")
                ? trimmed.substring(7).trim()
                : trimmed;

        if (!expectedKey.equals(providedKey)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid SePay Webhook API Key");
        }
    }

    private String extractPaymentCode(String codeField, String contentField) {
        for (String candidate : new String[]{codeField, contentField}) {
            if (candidate == null || candidate.isBlank()) continue;
            Matcher matcher = PAYMENT_CODE_PATTERN.matcher(candidate.toUpperCase(Locale.ROOT));
            if (matcher.find()) {
                return matcher.group();
            }
        }
        return null;
    }

    private String buildQrUrl(String accountNumber, String bankCode, BigDecimal amount, String paymentCode) {
        long vndAmount = amount != null ? amount.setScale(0, RoundingMode.HALF_UP).longValue() : 0L;
        return "https://qr.sepay.vn/img?acc=" + urlEncode(accountNumber)
                + "&bank=" + urlEncode(bankCode)
                + "&amount=" + vndAmount
                + "&des=" + urlEncode(paymentCode)
                + "&template=compact2";
    }

    private String urlEncode(String value) {
        return URLEncoder.encode(value == null ? "" : value, StandardCharsets.UTF_8);
    }

    private static String formatVnd(BigDecimal amount) {
        if (amount == null) return "0 VND";
        return NumberFormat.getInstance(Locale.US)
                .format(amount.setScale(0, RoundingMode.HALF_UP)) + " VND";
    }

    private void verifyOwnerOrStaffAdmin(Payment payment, User currentUser) {
        if (currentUser == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please sign in!");
        }
        boolean isPrivileged = "ROLE_ADMIN".equalsIgnoreCase(currentUser.getRole())
                || "ROLE_STAFF".equalsIgnoreCase(currentUser.getRole());
        boolean isOwner = payment.getUser() != null && payment.getUser().getId().equals(currentUser.getId());

        if (!isOwner && !isPrivileged) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to access this transaction!");
        }
    }

    private String serializeQuietly(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "{}";
        }
    }
}
