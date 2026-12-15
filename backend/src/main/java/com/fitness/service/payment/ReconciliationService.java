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
 * Bank transaction reconciliation: Admin views and resolves flagged transfers.
 */
@Service
@RequiredArgsConstructor
public class ReconciliationService {

    // Statuses flagged for Admin resolution
    public static final List<String> ACTION_STATUSES = List.of(
            BankTransaction.DUPLICATE, BankTransaction.LATE, BankTransaction.UNDERPAID,
            BankTransaction.OVERPAID, BankTransaction.UNMATCHED);

    private final BankTransactionRepository bankTransactionRepository;
    private final SePayPaymentService sePayPaymentService;

    /**
     * filter: ACTION (default, needs action) | ALL | specific status (MATCHED, REFUNDED...)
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
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bank transaction not found #" + id));

        if (!tx.needsAction()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Transaction has already been resolved (status " + tx.getStatus() + ")");
        }

        String action = request.action().toUpperCase(Locale.ROOT);
        if (BankTransaction.REACTIVATED.equals(action)) {
            if (!BankTransaction.LATE.equals(tx.getStatus())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Only late transfers (LATE) can be reactivated");
            }
            sePayPaymentService.reactivateLatePayment(tx);
            tx.setRefundAmount(null);
        } else if (BankTransaction.REFUNDED.equals(action)) {
            if (tx.getRefundAmount() == null) {
                tx.setRefundAmount(tx.getAmount());
            }
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid resolution action: " + action);
        }

        tx.setStatus(action);
        tx.setNote(request.note() == null || request.note().isBlank() ? null : request.note().trim());
        tx.setResolvedBy(admin);
        tx.setResolvedAt(LocalDateTime.now());
        return BankTransactionResponse.from(bankTransactionRepository.save(tx));
    }
}
