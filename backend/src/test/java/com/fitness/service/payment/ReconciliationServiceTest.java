package com.fitness.service.payment;

import com.fitness.dto.admin.BankTransactionResponse;
import com.fitness.dto.admin.ResolveBankTransactionRequest;
import com.fitness.model.BankTransaction;
import com.fitness.model.User;
import com.fitness.repository.BankTransactionRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReconciliationServiceTest {

    @Mock private BankTransactionRepository bankTransactionRepository;
    @Mock private SePayPaymentService sePayPaymentService;

    @InjectMocks
    private ReconciliationService reconciliationService;

    private static User adminUser() {
        return User.builder().id(1L).fullName("Admin").role("ROLE_ADMIN").build();
    }

    @Test
    @DisplayName("PAY-36: txId not found -> 404")
    void resolve_notFound_404() {
        when(bankTransactionRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> reconciliationService.resolve(
                999L, new ResolveBankTransactionRequest("REFUNDED", "note"), adminUser()
        ))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND))
                .hasMessageContaining("Bank transaction not found #999");
    }

    @Test
    @DisplayName("PAY-37: already resolved transaction -> 409")
    void resolve_alreadyResolved_throws() {
        BankTransaction tx = BankTransaction.builder()
                .id(1L)
                .status(BankTransaction.REFUNDED)
                .detectedStatus(BankTransaction.OVERPAID)
                .amount(new BigDecimal("100000"))
                .build();
        when(bankTransactionRepository.findById(1L)).thenReturn(Optional.of(tx));

        assertThatThrownBy(() -> reconciliationService.resolve(
                1L, new ResolveBankTransactionRequest("REFUNDED", null), adminUser()
        ))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT))
                .hasMessageContaining("Transaction has already been resolved");
    }

    @Test
    @DisplayName("PAY-38: invalid action -> 400")
    void resolve_invalidAction_400() {
        BankTransaction tx = BankTransaction.builder()
                .id(1L)
                .status(BankTransaction.OVERPAID)
                .detectedStatus(BankTransaction.OVERPAID)
                .amount(new BigDecimal("100000"))
                .build();
        when(bankTransactionRepository.findById(1L)).thenReturn(Optional.of(tx));

        assertThatThrownBy(() -> reconciliationService.resolve(
                1L, new ResolveBankTransactionRequest("XYZ", null), adminUser()
        ))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Invalid resolution action");
    }

    @Test
    @DisplayName("PAY-39: REACTIVATED on non-LATE transaction -> 400")
    void resolve_reactivateNonLate_rejected() {
        BankTransaction tx = BankTransaction.builder()
                .id(1L)
                .status(BankTransaction.OVERPAID)
                .detectedStatus(BankTransaction.OVERPAID)
                .amount(new BigDecimal("600000"))
                .build();
        when(bankTransactionRepository.findById(1L)).thenReturn(Optional.of(tx));

        assertThatThrownBy(() -> reconciliationService.resolve(
                1L, new ResolveBankTransactionRequest("REACTIVATED", "reactivate"), adminUser()
        ))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Only late transfers (LATE) can be reactivated");

        verifyNoInteractions(sePayPaymentService);
    }

    @Test
    @DisplayName("PAY-40: summary returns count of transactions needing reconciliation by ACTION_STATUSES")
    void summary_countsByStatus() {
        when(bankTransactionRepository.countByStatusIn(ReconciliationService.ACTION_STATUSES)).thenReturn(7L);

        Map<String, Long> result = reconciliationService.summary();

        assertThat(result).containsEntry("needsAction", 7L);
        assertThat(ReconciliationService.ACTION_STATUSES).containsExactlyInAnyOrder(
                BankTransaction.DUPLICATE,
                BankTransaction.LATE,
                BankTransaction.UNDERPAID,
                BankTransaction.OVERPAID,
                BankTransaction.UNMATCHED
        );
    }

    @Test
    @DisplayName("resolve REFUNDED -> updates status to REFUNDED, saves resolver and note")
    void resolve_refunded_marksRefunded() {
        BankTransaction tx = BankTransaction.builder()
                .id(2L)
                .status(BankTransaction.UNMATCHED)
                .detectedStatus(BankTransaction.UNMATCHED)
                .amount(new BigDecimal("200000"))
                .build();
        when(bankTransactionRepository.findById(2L)).thenReturn(Optional.of(tx));
        when(bankTransactionRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        BankTransactionResponse res = reconciliationService.resolve(
                2L, new ResolveBankTransactionRequest("REFUNDED", "  Refund transferred  "), adminUser()
        );

        assertThat(res.status()).isEqualTo(BankTransaction.REFUNDED);
        assertThat(res.refundAmount()).isEqualByComparingTo("200000");
        assertThat(res.note()).isEqualTo("Refund transferred");
        assertThat(res.resolvedByName()).isEqualTo("Admin");
        assertThat(res.resolvedAt()).isNotNull();
    }

    @Test
    @DisplayName("resolve REACTIVATED on LATE -> calls reactivateLatePayment and clears refundAmount")
    void resolve_reactivateLate_callsSePayAndMarksReactivated() {
        BankTransaction tx = BankTransaction.builder()
                .id(3L)
                .status(BankTransaction.LATE)
                .detectedStatus(BankTransaction.LATE)
                .amount(new BigDecimal("500000"))
                .refundAmount(new BigDecimal("500000"))
                .build();
        when(bankTransactionRepository.findById(3L)).thenReturn(Optional.of(tx));
        when(bankTransactionRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        BankTransactionResponse res = reconciliationService.resolve(
                3L, new ResolveBankTransactionRequest("REACTIVATED", "Reactivated for customer"), adminUser()
        );

        verify(sePayPaymentService).reactivateLatePayment(tx);
        assertThat(res.status()).isEqualTo(BankTransaction.REACTIVATED);
        assertThat(res.refundAmount()).isNull();
    }
}
