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
     * 1. Tạo bản ghi thanh toán VietQR (dùng chung cho ORDER, ENROLLMENT, POS)
     */
    @Transactional
    public PaymentInfoResponse createVietQrPayment(User user, String refType, Long refId, BigDecimal amount, User staff) {
        String normalizedRefType = refType.toUpperCase(Locale.ROOT);
        String prefix = switch (normalizedRefType) {
            case "ORDER" -> "FLORD";
            case "ENROLLMENT" -> "FLPKG";
            case "POS" -> "FLPOS";
            default -> throw new IllegalArgumentException("Loại tham chiếu không hợp lệ: " + refType);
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
     * 2. Tạo bản ghi thanh toán đã thu tiền ngay (dùng cho POS CASH hoặc COD hoàn tất)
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
     * 3. Frontend polling kiểm tra trạng thái giao dịch (3 giây/lần)
     */
    @Transactional
    public PaymentInfoResponse getPaymentStatus(String paymentCode, User currentUser) {
        Payment payment = paymentRepository.findByPaymentCode(paymentCode.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy giao dịch: " + paymentCode));

        verifyOwnerOrStaffAdmin(payment, currentUser);

        // Nếu đã quá hạn mà Scheduler chưa kịp quét thì đánh dấu hết hạn luôn
        if ("PENDING".equals(payment.getStatus())
                && payment.getExpiresAt() != null
                && payment.getExpiresAt().isBefore(LocalDateTime.now())) {
            expireSinglePayment(payment);
        }

        return PaymentInfoResponse.from(payment, paymentProperties.getSepay().getBankName());
    }

    /**
     * 4. Người dùng / Lễ tân chủ động hủy giao dịch QR đang PENDING
     */
    @Transactional
    public PaymentInfoResponse cancelPayment(String paymentCode, User currentUser) {
        Payment payment = paymentRepository.findByPaymentCodeForUpdate(paymentCode.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy giao dịch: " + paymentCode));

        verifyOwnerOrStaffAdmin(payment, currentUser);

        if (!"PENDING".equals(payment.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Chỉ có thể hủy giao dịch đang chờ thanh toán (trạng thái hiện tại: " + payment.getStatus() + ")");
        }

        payment.setStatus("CANCELLED");
        paymentRepository.save(payment);
        cancelSourceRecordAndRestoreResources(payment);

        return PaymentInfoResponse.from(payment, paymentProperties.getSepay().getBankName());
    }

    /**
     * 5. Nhận Webhook biến động số dư từ SePay.
     * - Mọi giao dịch tiền vào đều được ghi vào bank_transactions (kể cả bất thường).
     * - Chống xử lý trùng bằng unique gateway_transaction_id trong bank_transactions.
     * - Khóa dòng payment (SELECT ... FOR UPDATE) để 2 webhook đến cùng lúc không cùng thấy PENDING.
     * - Không bao giờ ném lỗi cho trường hợp bất thường -> luôn trả 200 để SePay không gửi lại.
     */
    @Transactional
    public void handleSePayWebhook(String authorizationHeader, SePayWebhookRequest payload) {
        // 5.1. Xác thực API Key từ Header: Authorization: Apikey <KEY>
        validateWebhookApiKey(authorizationHeader);

        if (payload == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Webhook payload rỗng");
        }

        // 5.2. Chỉ xử lý giao dịch tiền VÀO ("in")
        if (!"in".equalsIgnoreCase(payload.getTransferType())) {
            log.info("[SePay Webhook] Bỏ qua giao dịch không phải tiền vào: type={}", payload.getTransferType());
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
     * 6. Giả lập đối soát thành công (chỉ dùng khi dev/test local) — đi qua đúng luồng webhook thật
     */
    @Transactional
    public PaymentInfoResponse simulatePaidForDev(String paymentCode) {
        if (!paymentProperties.isDevSimulateEnabled()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chế độ giả lập thanh toán đang tắt!");
        }

        String code = paymentCode.trim().toUpperCase(Locale.ROOT);
        Payment payment = paymentRepository.findByPaymentCode(code)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy giao dịch: " + paymentCode));

        if (!"PENDING".equals(payment.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giao dịch không ở trạng thái PENDING");
        }

        long now = System.currentTimeMillis();
        processIncomingTransfer("DEV-" + now, "DEV-REF-" + payment.getId(), payment.getAmount(),
                code, code, LocalDateTime.now().toString(), "{\"simulated\":true}");
        Payment refreshed = paymentRepository.findByPaymentCode(code).orElse(payment);
        return PaymentInfoResponse.from(refreshed, paymentProperties.getSepay().getBankName());
    }

    /**
     * 7. Dùng bởi Scheduler để hết hạn giao dịch quá hạn (khóa dòng để không đè lên trạng thái PAID từ webhook)
     */
    @Transactional
    public void expireSinglePayment(Payment payment) {
        Payment locked = lockPayment(payment);
        if (!"PENDING".equals(locked.getStatus())) return;
        locked.setStatus("EXPIRED");
        paymentRepository.save(locked);
        cancelSourceRecordAndRestoreResources(locked);
        log.info("[PaymentScheduler] Đã tự động hết hạn thanh toán {} ({} #{})",
                locked.getPaymentCode(), locked.getRefType(), locked.getRefId());
    }

    /**
     * 8. Admin "Kích hoạt lại" gói tập cho khoản chuyển trễ (LATE) thay vì hoàn tiền.
     * Chỉ áp dụng cho ENROLLMENT / POS; đơn hàng sản phẩm đã hoàn kho nên chỉ có thể hoàn tiền.
     */
    @Transactional
    public void reactivateLatePayment(BankTransaction tx) {
        if (tx.getPayment() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giao dịch không gắn với mã thanh toán nào");
        }
        Payment payment = paymentRepository.findByPaymentCodeForUpdate(tx.getPayment().getPaymentCode())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thanh toán"));

        if (!"ENROLLMENT".equals(payment.getRefType()) && !"POS".equals(payment.getRefType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Chỉ kích hoạt lại được gói tập. Đơn hàng sản phẩm đã hoàn kho, vui lòng hoàn tiền.");
        }
        if (!"EXPIRED".equals(payment.getStatus()) && !"CANCELLED".equals(payment.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Thanh toán đang ở trạng thái " + payment.getStatus() + ", không thể kích hoạt lại");
        }

        PackageEnrollment enrollment = enrollmentRepository.findById(payment.getRefId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đăng ký gói tập"));
        if (enrollment.getStatus() != EnrollmentStatus.CANCELLED
                && enrollment.getStatus() != EnrollmentStatus.PENDING_PAYMENT) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Gói tập đang ở trạng thái " + enrollment.getStatus() + ", không thể kích hoạt lại");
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
                    "Gói tập đã được kích hoạt",
                    "Khoản chuyển " + formatVnd(tx.getAmount()) + " cho mã " + payment.getPaymentCode()
                            + " đã được ghi nhận. Gói tập của bạn đã được kích hoạt.",
                    "/client/my-packages");
        }

        if (enrollment.getVoucherCode() != null && !enrollment.getVoucherCode().isBlank()) {
            String vCode = enrollment.getVoucherCode().trim();
            voucherRepository.findByCodeIgnoreCase(vCode).ifPresent(v -> {
                int updated = voucherRepository.incrementUsedCountIfAvailable(v.getId());
                if (updated == 0) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Mã giảm giá " + v.getCode() + " đã hết lượt sử dụng, không thể kích hoạt lại. Vui lòng hoàn tiền.");
                }
            });
        }
    }

    // ==================== XỬ LÝ GIAO DỊCH TIỀN VÀO ====================

    private void processIncomingTransfer(String gwTxId, String refCode, BigDecimal amount, String codeField,
                                         String contentField, String transactionDate, String rawJson) {
        // 1. Chống xử lý trùng: SePay gửi lại cùng 1 giao dịch -> bỏ qua
        if (gwTxId != null && bankTransactionRepository.findByGatewayTransactionId(gwTxId).isPresent()) {
            log.info("[SePay Webhook] Giao dịch {} đã được ghi nhận trước đó, bỏ qua.", gwTxId);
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

        // 2. Không có mã FitLife trong nội dung -> UNMATCHED
        Optional<Payment> paymentOpt = paymentCode == null
                ? Optional.empty()
                : paymentRepository.findByPaymentCodeForUpdate(paymentCode); // khóa dòng
        if (paymentOpt.isEmpty()) {
            setDetected(tx, BankTransaction.UNMATCHED, received);
            bankTransactionRepository.saveAndFlush(tx);
            log.warn("[SePay Webhook] Không khớp mã thanh toán: code={}, content='{}'", paymentCode, contentField);
            alertStaff(tx, null);
            return;
        }

        Payment payment = paymentOpt.get();
        tx.setPayment(payment);
        tx.setUser(payment.getUser());

        String status = payment.getStatus();
        if ("PAID".equals(status)) {
            // Mã đã thanh toán -> khoản này là chuyển trùng
            setDetected(tx, BankTransaction.DUPLICATE, received);
        } else if (!"PENDING".equals(status)) {
            // EXPIRED / CANCELLED -> chuyển trễ / chuyển sau khi hủy
            setDetected(tx, BankTransaction.LATE, received);
        } else if (received.compareTo(payment.getAmount()) < 0) {
            // Chuyển thiếu: giữ đơn ở PENDING, ghi nhận để hoàn tiền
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
            log.warn("[SePay Webhook] Giao dịch bất thường {}: code={}, amount={}, payment status={}",
                    tx.getStatus(), paymentCode, received, status);
            // Chỉ báo Admin/Staff xử lý, không gửi thông báo cho khách
            alertStaff(tx, payment);
        }
    }

    private static void setDetected(BankTransaction tx, String status, BigDecimal refundAmount) {
        tx.setStatus(status);
        tx.setDetectedStatus(status);
        tx.setRefundAmount(refundAmount);
    }

    private void alertStaff(BankTransaction tx, Payment payment) {
        String code = tx.getPaymentCode() != null ? tx.getPaymentCode() : "(không có mã)";
        User customer = payment != null ? payment.getUser() : null;
        String who = customer == null ? "không xác định"
                : customer.getFullName() + (customer.getPhone() != null ? " (" + customer.getPhone() + ")" : "");
        String title = "Giao dịch cần đối soát: " + tx.getStatus();
        String message = "Nhận " + formatVnd(tx.getAmount()) + " — mã " + code + " — khách: " + who
                + ". Số tiền dư/cần xử lý: " + formatVnd(tx.getRefundAmount()) + ".";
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

    // ==================== HELPER NỘI BỘ ====================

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

        log.info("[SePay] Đã xác nhận PAID & kích hoạt {} #{} (code={})",
                payment.getRefType(), payment.getRefId(), payment.getPaymentCode());
    }

    private void cancelSourceRecordAndRestoreResources(Payment payment) {
        if ("ORDER".equals(payment.getRefType()) && payment.getRefId() != null) {
            orderRepository.findById(payment.getRefId()).ifPresent(order -> {
                if (order.getOrderStatus() == Order.OrderStatus.PENDING) {
                    order.cancel(); // Tự động hoàn tồn kho sản phẩm!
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
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Chưa cấu hình SePay Webhook API Key");
        }
        if (authHeader == null || authHeader.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Thiếu Header Authorization Apikey");
        }

        String trimmed = authHeader.trim();
        String providedKey = trimmed.toLowerCase(Locale.ROOT).startsWith("apikey ")
                ? trimmed.substring(7).trim()
                : trimmed;

        if (!expectedKey.equals(providedKey)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "SePay Webhook API Key không hợp lệ");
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
        if (amount == null) return "0 ₫";
        return NumberFormat.getInstance(Locale.forLanguageTag("vi-VN"))
                .format(amount.setScale(0, RoundingMode.HALF_UP)) + " ₫";
    }

    private void verifyOwnerOrStaffAdmin(Payment payment, User currentUser) {
        if (currentUser == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập!");
        }
        boolean isPrivileged = "ROLE_ADMIN".equalsIgnoreCase(currentUser.getRole())
                || "ROLE_STAFF".equalsIgnoreCase(currentUser.getRole());
        boolean isOwner = payment.getUser() != null && payment.getUser().getId().equals(currentUser.getId());

        if (!isOwner && !isPrivileged) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền thao tác trên giao dịch này!");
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
