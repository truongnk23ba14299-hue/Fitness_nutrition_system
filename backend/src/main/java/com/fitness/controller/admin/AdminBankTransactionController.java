package com.fitness.controller.admin;

import com.fitness.dto.admin.BankTransactionResponse;
import com.fitness.dto.admin.ResolveBankTransactionRequest;
import com.fitness.model.User;
import com.fitness.service.payment.ReconciliationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Đối soát giao dịch ngân hàng (nằm dưới /api/admin/** -> chỉ ADMIN)
 */
@RestController
@RequestMapping("/api/admin/bank-transactions")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class AdminBankTransactionController {

    private final ReconciliationService reconciliationService;

    // GET /api/admin/bank-transactions?status=ACTION|ALL|DUPLICATE|LATE|...
    @GetMapping
    public ResponseEntity<List<BankTransactionResponse>> list(@RequestParam(required = false) String status) {
        return ResponseEntity.ok(reconciliationService.list(status));
    }

    @GetMapping("/summary")
    public ResponseEntity<Map<String, Long>> summary() {
        return ResponseEntity.ok(reconciliationService.summary());
    }

    // PUT /api/admin/bank-transactions/{id}/resolve  body { action: REFUNDED|REACTIVATED, note }
    @PutMapping("/{id}/resolve")
    public ResponseEntity<BankTransactionResponse> resolve(
            @PathVariable Long id,
            @Valid @RequestBody ResolveBankTransactionRequest request,
            @AuthenticationPrincipal User admin
    ) {
        return ResponseEntity.ok(reconciliationService.resolve(id, request, admin));
    }
}
