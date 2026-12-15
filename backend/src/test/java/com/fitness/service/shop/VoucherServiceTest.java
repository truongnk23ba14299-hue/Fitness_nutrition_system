package com.fitness.service.shop;

import com.fitness.dto.shop.ValidateVoucherRequest;
import com.fitness.dto.shop.ValidateVoucherResponse;
import com.fitness.model.Voucher;
import com.fitness.repository.VoucherRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;


@ExtendWith(MockitoExtension.class)
class VoucherServiceTest {

    @Mock
    private VoucherRepository voucherRepository;   // mocked, no DB access

    @InjectMocks
    private VoucherService voucherService;          // system under test

    // ---------------------------------------------------------------
    // Helper: default valid voucher; each test overrides only one field
    // ---------------------------------------------------------------
    private static Voucher validVoucher() {
        return Voucher.builder()
                .id(1L)
                .code("SALE10")
                .title("10% off")
                .discountType(Voucher.DiscountType.PERCENT)
                .discountValue(new BigDecimal("10"))
                .maxDiscount(null)
                .minOrderValue(BigDecimal.ZERO)
                .quantity(100)
                .usedCount(0)
                .scope("ALL")
                .isActive(true)
                .startDate(LocalDateTime.now().minusDays(1))
                .expiryDate(LocalDateTime.now().plusDays(30))
                .build();
    }

    private static ValidateVoucherRequest request(String code, String subtotal, String scope) {
        return new ValidateVoucherRequest(code, new BigDecimal(subtotal), scope);
    }

    private void givenVoucherInDb(Voucher v) {
        when(voucherRepository.findByCodeIgnoreCase(v.getCode())).thenReturn(Optional.of(v));
    }

    
    @Nested
    @DisplayName("validateVoucher - invalid codes")
    class InvalidCases {

        @Test
        @DisplayName("VOU-01: blank code -> invalid, no DB query")
        void validateVoucher_emptyCode_invalid() {
            // WHEN
            ValidateVoucherResponse res = voucherService.validateVoucher(request("   ", "500000", "ALL"));

            // THEN
            assertThat(res.valid()).isFalse();
            assertThat(res.message()).isEqualTo("Please enter a voucher code.");
            assertThat(res.discountAmount()).isEqualByComparingTo("0");
            assertThat(res.finalAmount()).isEqualByComparingTo("500000");
            verify(voucherRepository, never()).findByCodeIgnoreCase(org.mockito.ArgumentMatchers.anyString());
        }

        @Test
        @DisplayName("VOU-02: non-existent code -> invalid")
        void validateVoucher_notExist_invalid() {
            when(voucherRepository.findByCodeIgnoreCase("KHONGCO")).thenReturn(Optional.empty());

            ValidateVoucherResponse res = voucherService.validateVoucher(request("khongco", "500000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("does not exist");
        }

        @Test
        @DisplayName("VOU-03: expired voucher -> invalid")
        void validateVoucher_expired_invalid() {
            Voucher v = validVoucher();
            v.setExpiryDate(LocalDateTime.now().minusDays(1));
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("has expired");
        }

        @Test
        @DisplayName("VOU-04: not yet active voucher -> invalid")
        void validateVoucher_notStarted_invalid() {
            Voucher v = validVoucher();
            v.setStartDate(LocalDateTime.now().plusDays(1));
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("is not valid yet");
        }

        @Test
        @DisplayName("VOU-05: usage limit reached -> invalid")
        void validateVoucher_outOfQuantity_invalid() {
            Voucher v = validVoucher();
            v.setQuantity(10);
            v.setUsedCount(10);
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("has reached its usage limit");
        }

        @Test
        @DisplayName("VOU-06: subtotal below minimum order -> invalid")
        void validateVoucher_belowMinOrder_invalid() {
            Voucher v = validVoucher();
            v.setMinOrderValue(new BigDecimal("500000"));
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "300000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).startsWith("Minimum order");
            assertThat(res.finalAmount()).isEqualByComparingTo("300000"); // no discount applied
        }

        @Test
        @DisplayName("VOU-07: PACKAGE-only voucher applied to PRODUCT -> invalid")
        void validateVoucher_wrongScope_invalid() {
            Voucher v = validVoucher();
            v.setScope("PACKAGE");
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "PRODUCT"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("only applies to Membership Packages");
        }

        @Test
        @DisplayName("Inactive voucher -> invalid")
        void validateVoucher_inactive_invalid() {
            Voucher v = validVoucher();
            v.setIsActive(false);
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("currently inactive");
        }
    }

    // ===============================================================
    // 2. Discount calculation
    // ===============================================================
    @Nested
    @DisplayName("validateVoucher - discount calculation")
    class DiscountCalculation {

        @Test
        @DisplayName("10% off 500k order -> 50k discount, 450k final")
        void validateVoucher_percent_discountCorrect() {
            givenVoucherInDb(validVoucher());

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "ALL"));

            assertThat(res.valid()).isTrue();
            assertThat(res.discountAmount()).isEqualByComparingTo("50000");
            assertThat(res.finalAmount()).isEqualByComparingTo("450000");
            assertThat(res.voucher().code()).isEqualTo("SALE10");
        }

        @Test
        @DisplayName("VOU-08: 20% capped at 100k on 1M order -> 100k discount")
        void validateVoucher_percentWithCap_discountCapped() {
            Voucher v = validVoucher();
            v.setDiscountValue(new BigDecimal("20"));
            v.setMaxDiscount(new BigDecimal("100000"));
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "1000000", "ALL"));

            assertThat(res.valid()).isTrue();
            assertThat(res.discountAmount()).isEqualByComparingTo("100000"); // capped, not 200k
            assertThat(res.finalAmount()).isEqualByComparingTo("900000");
        }

        @Test
        @DisplayName("VOU-09: fixed 500k discount on 300k order -> capped at 300k, never negative")
        void validateVoucher_fixedGreaterThanTotal_notNegative() {
            Voucher v = validVoucher();
            v.setDiscountType(Voucher.DiscountType.FIXED);
            v.setDiscountValue(new BigDecimal("500000"));
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "300000", "ALL"));

            assertThat(res.valid()).isTrue();
            assertThat(res.discountAmount()).isEqualByComparingTo("300000");
            assertThat(res.finalAmount()).isEqualByComparingTo("0");
        }

        @Test
        @DisplayName("VOU-10: lowercase code is accepted")
        void validateVoucher_lowercaseCode_valid() {
            givenVoucherInDb(validVoucher());

            ValidateVoucherResponse res = voucherService.validateVoucher(request("  sale10 ", "500000", "ALL"));

            assertThat(res.valid()).isTrue();
        }
    }

    // ===============================================================
    // 3. Apply and consume usage (applyAndConsumeVoucher)
    // ===============================================================
    @Nested
    @DisplayName("applyAndConsumeVoucher")
    class ApplyAndConsume {

        @Test
        @DisplayName("No code provided -> returns null, does not consume")
        void applyAndConsume_noCode_returnsNull() {
            assertThat(voucherService.applyAndConsumeVoucher(null, new BigDecimal("500000"), "ALL")).isNull();
            verify(voucherRepository, never()).incrementUsedCountIfAvailable(anyLong());
        }

        @Test
        @DisplayName("Valid code -> consumes 1 slot")
        void applyAndConsume_valid_incrementsUsage() {
            givenVoucherInDb(validVoucher());
            when(voucherRepository.incrementUsedCountIfAvailable(1L)).thenReturn(1);

            ValidateVoucherResponse res = voucherService.applyAndConsumeVoucher("SALE10", new BigDecimal("500000"), "ALL");

            assertThat(res.valid()).isTrue();
            verify(voucherRepository).incrementUsedCountIfAvailable(1L);
        }

        @Test
        @DisplayName("Invalid code -> 400, does not consume")
        void applyAndConsume_invalid_throws400() {
            Voucher v = validVoucher();
            v.setExpiryDate(LocalDateTime.now().minusDays(1));
            givenVoucherInDb(v);

            assertThatThrownBy(() -> voucherService.applyAndConsumeVoucher("SALE10", new BigDecimal("500000"), "ALL"))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("has expired");

            verify(voucherRepository, never()).incrementUsedCountIfAvailable(anyLong());
        }

        @Test
        @DisplayName("VOU-11: last slot taken concurrently -> 409")
        void applyAndConsume_lastSlotTaken_throws409() {
            givenVoucherInDb(validVoucher());
            when(voucherRepository.incrementUsedCountIfAvailable(1L)).thenReturn(0); // atomic UPDATE affected 0 rows

            assertThatThrownBy(() -> voucherService.applyAndConsumeVoucher("SALE10", new BigDecimal("500000"), "ALL"))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.CONFLICT))
                    .hasMessageContaining("has just run out of uses");
        }
    }

    // ===============================================================
    // 4. Release usage (releaseVoucher)
    // ===============================================================
    @Test
    @DisplayName("VOU-13: releaseVoucher calls decrement with trimmed code; ignores blank")
    void releaseVoucher_trimsCode_andIgnoresBlank() {
        voucherService.releaseVoucher("  SALE10  ");
        voucherService.releaseVoucher("   ");
        voucherService.releaseVoucher(null);

        verify(voucherRepository).decrementUsedCount("SALE10");
        verify(voucherRepository, org.mockito.Mockito.times(1))
                .decrementUsedCount(org.mockito.ArgumentMatchers.anyString());
    }
}
