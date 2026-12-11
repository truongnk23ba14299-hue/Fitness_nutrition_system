package com.fitness.service.payment;

import com.fitness.dto.admin.BankTransactionResponse;
import com.fitness.dto.admin.ResolveBankTransactionRequest;
import com.fitness.model.BankTransaction;
import com.fitness.model.User;
import com.fitness.repository.BankTransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Đối soát giao dịch ngân hàng: Admin xem & xử lý các khoản chuyển bất thường.
 */
@Service
@RequiredArgsConstructor
public class ReconciliationService {

    // Trạng thái phát hiện cần Admin xử lý
    public static final List<String> ACTION_STATUSES = List.of(
            BankTransaction.DUPLICATE, BankTransaction.LATE, BankTransaction.UNDERPAID,
            BankTransaction.OVERPAID, BankTransaction.UNMATCHED);

    private final BankTransactionRepository bankTransactionRepository;
    private final SePayPaymentService sePayPaymentService;

    /**
     * filter: ACTION (mặc định, cần xử lý) | ALL | một trạng thái cụ thể (MATCHED, REFUNDED...)
     */
    @Transactional(readOnly = true)
    public List<BankTransactionResponse> list(String filter) {
        String f = filter == null || filter.isBlank() ? "ACTION" : filter.trim().toUpperCase(Locale.ROOT);
        List<BankTransaction> rows = switch (f) {
            case "ALL" -> bankTransactionRepository.findAllByOrderByCreatedAtDescIdDesc();
            case "ACTION" -> bankTransactionRepository.findByStatusInOrderByCreatedAtDescIdDesc(ACTION_STATUSES);
            default -> bankTransactionRepository.findByStatusInOrderByCreatedAtDescIdDesc(List.of(f));
        };
        return rows.stream().map(BankTransactionResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Long> summary() {
        return Map.of("needsAction", bankTransactionRepository.countByStatusIn(ACTION_STATUSES));
    }

    @Transactional
    public BankTransactionResponse resolve(Long id, ResolveBankTransactionRequest request, User admin) {
        BankTransaction tx = bankTransactionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy giao dịch #" + id));

        if (!tx.needsAction()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Giao dịch đã được xử lý (trạng thái " + tx.getStatus() + ")");
        }

        String action = request.action().toUpperCase(Locale.ROOT);
        if (BankTransaction.REACTIVATED.equals(action)) {
            if (!BankTransaction.LATE.equals(tx.getStatus())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Chỉ kích hoạt lại được khoản chuyển trễ (LATE)");
            }
            sePayPaymentService.reactivateLatePayment(tx);
            tx.setRefundAmount(null);
        } else if (BankTransaction.REFUNDED.equals(action)) {
            if (tx.getRefundAmount() == null) {
                tx.setRefundAmount(tx.getAmount());
            }
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cách xử lý không hợp lệ: " + action);
        }

        tx.setStatus(action);
        tx.setNote(request.note() == null || request.note().isBlank() ? null : request.note().trim());
        tx.setResolvedBy(admin);
        tx.setResolvedAt(LocalDateTime.now());
        return BankTransactionResponse.from(bankTransactionRepository.save(tx));
    }
}
