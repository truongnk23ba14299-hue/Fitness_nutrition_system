package com.fitness.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Sổ ghi MỌI giao dịch tiền vào nhận từ webhook SePay (kể cả giao dịch bất thường).
 * - Chống xử lý trùng webhook bằng ràng buộc unique trên gateway_transaction_id.
 * - Giao dịch bất thường (chuyển trùng, chuyển trễ, thiếu, dư, sai nội dung) được giữ lại để Admin hoàn tiền.
 */
@Entity
@Table(name = "bank_transactions", indexes = {
        @Index(name = "idx_bank_tx_status", columnList = "status"),
        @Index(name = "idx_bank_tx_user", columnList = "user_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BankTransaction {

    // Trạng thái
    public static final String MATCHED = "MATCHED";         // Khớp đúng, đã kích hoạt đơn/gói
    public static final String OVERPAID = "OVERPAID";       // Khớp & kích hoạt, nhưng chuyển dư -> cần hoàn phần dư
    public static final String DUPLICATE = "DUPLICATE";     // Mã đã được thanh toán trước đó -> cần hoàn
    public static final String LATE = "LATE";               // Chuyển sau khi mã đã hết hạn / bị hủy
    public static final String UNDERPAID = "UNDERPAID";     // Chuyển thiếu tiền
    public static final String UNMATCHED = "UNMATCHED";     // Không tìm được mã FitLife trong nội dung
    public static final String REFUNDED = "REFUNDED";       // Admin đã hoàn tiền
    public static final String REACTIVATED = "REACTIVATED"; // Admin đã ghi nhận & kích hoạt lại gói tập

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "gateway_transaction_id", unique = true, length = 100)
    private String gatewayTransactionId;

    @Column(name = "gateway_reference_code", length = 100)
    private String gatewayReferenceCode;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal amount;

    @Column(columnDefinition = "TEXT")
    private String content;

    @Column(name = "payment_code", length = 50)
    private String paymentCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "payment_id")
    private Payment payment;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false, length = 20)
    private String status;

    // Trạng thái phát hiện ban đầu (giữ lại sau khi Admin xử lý xong)
    @Column(name = "detected_status", nullable = false, length = 20)
    private String detectedStatus;

    // Số tiền cần hoàn cho khách (toàn bộ hoặc phần dư)
    @Column(name = "refund_amount", precision = 14, scale = 2)
    private BigDecimal refundAmount;

    @Column(name = "transaction_date", length = 40)
    private String transactionDate;

    @Column(name = "raw_payload", columnDefinition = "TEXT")
    private String rawPayload;

    @Column(columnDefinition = "TEXT")
    private String note;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "resolved_by")
    private User resolvedBy;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    public boolean needsAction() {
        return OVERPAID.equals(status) || DUPLICATE.equals(status) || LATE.equals(status)
                || UNDERPAID.equals(status) || UNMATCHED.equals(status);
    }
}
