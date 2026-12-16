package com.fitness.service.admin;

import com.fitness.dto.admin.CreateVoucherRequest;
import com.fitness.dto.admin.UpdateVoucherRequest;
import com.fitness.dto.shop.VoucherResponse;
import com.fitness.model.Voucher;
import com.fitness.repository.VoucherRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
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
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminVoucherServiceTest {

    @Mock
    private VoucherRepository voucherRepository;

    @InjectMocks
    private AdminVoucherService adminVoucherService;

    private static final LocalDateTime START = LocalDateTime.now().minusDays(1);
    private static final LocalDateTime EXPIRY = LocalDateTime.now().plusDays(30);

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static CreateVoucherRequest createRequest(String code) {
        return new CreateVoucherRequest(
                code, "  10% off  ",
                Voucher.DiscountType.PERCENT, new BigDecimal("10"),
                new BigDecimal("100000"), BigDecimal.ZERO,
                50, "PRODUCT", null, START, EXPIRY);
    }

    private static UpdateVoucherRequest updateRequest(int quantity) {
        return new UpdateVoucherRequest(
                "10% off", Voucher.DiscountType.PERCENT, new BigDecimal("10"),
                null, BigDecimal.ZERO, quantity, "ALL", true, START, EXPIRY);
    }

    private static Voucher existingVoucher(int quantity, int usedCount) {
        return Voucher.builder()
                .id(1L).code("SALE10").title("10% off")
                .discountType(Voucher.DiscountType.PERCENT).discountValue(new BigDecimal("10"))
                .minOrderValue(BigDecimal.ZERO)
                .quantity(quantity).usedCount(usedCount)
                .scope("ALL").isActive(true)
                .startDate(START).expiryDate(EXPIRY)
                .build();
    }

    private static void assertStatus(Throwable ex, HttpStatus status) {
        assertThat(ex).isInstanceOf(ResponseStatusException.class);
        assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(status);
    }

    // ===============================================================
    // createVoucher
    // ===============================================================
    @Nested
    @DisplayName("createVoucher")
    class CreateVoucher {

        @Test
        @DisplayName("AVO-01: Duplicate code -> 409, not saved")
        void createVoucher_duplicateCode_409() {
            when(voucherRepository.existsByCode("SALE10")).thenReturn(true);

            assertThatThrownBy(() -> adminVoucherService.createVoucher(createRequest("SALE10")))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.CONFLICT))
                    .hasMessageContaining("Voucher code already exists: SALE10");
            verify(voucherRepository, never()).save(any());
        }

        @Test
        @DisplayName("AVO-01b: Lowercase/whitespace code is normalized before duplicate check")
        void createVoucher_duplicateCodeLowercase_409() {
            when(voucherRepository.existsByCode("SALE10")).thenReturn(true);

            assertThatThrownBy(() -> adminVoucherService.createVoucher(createRequest("  sale10 ")))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.CONFLICT));
            verify(voucherRepository, never()).save(any());
        }

        @Test
        @DisplayName("AVO-02: Valid request -> saved with usedCount=0, upper-case code, trimmed title")
        void createVoucher_valid_saved() {
            when(voucherRepository.existsByCode("NEWYEAR")).thenReturn(false);
            when(voucherRepository.save(any(Voucher.class))).thenAnswer(inv -> inv.getArgument(0));

            VoucherResponse res = adminVoucherService.createVoucher(createRequest("newyear"));

            ArgumentCaptor<Voucher> captor = ArgumentCaptor.forClass(Voucher.class);
            verify(voucherRepository).save(captor.capture());
            Voucher saved = captor.getValue();

            assertThat(saved.getUsedCount()).isZero();
            assertThat(saved.getCode()).isEqualTo("NEWYEAR");
            assertThat(saved.getTitle()).isEqualTo("10% off");
            assertThat(saved.getQuantity()).isEqualTo(50);
            assertThat(saved.getScope()).isEqualTo("PRODUCT");
            assertThat(saved.getIsActive()).isTrue();            // isActive=null -> defaults to true
            assertThat(saved.getMaxDiscount()).isEqualByComparingTo("100000");
            assertThat(res.code()).isEqualTo("NEWYEAR");
            assertThat(res.usedCount()).isZero();
        }

        @Test
        @DisplayName("Expiry date before start date -> 400")
        void createVoucher_expiryBeforeStart_400() {
            CreateVoucherRequest req = new CreateVoucherRequest(
                    "BADDATE", "x", Voucher.DiscountType.FIXED, new BigDecimal("50000"),
                    null, BigDecimal.ZERO, 10, "ALL", true, EXPIRY, START);

            assertThatThrownBy(() -> adminVoucherService.createVoucher(req))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("Expiry date must be after start date");
            verify(voucherRepository, never()).save(any());
        }

        @Test
        @DisplayName("Percentage discount over 100 -> 400")
        void createVoucher_percentOver100_400() {
            CreateVoucherRequest req = new CreateVoucherRequest(
                    "TOOMUCH", "x", Voucher.DiscountType.PERCENT, new BigDecimal("150"),
                    null, BigDecimal.ZERO, 10, "ALL", true, START, EXPIRY);

            assertThatThrownBy(() -> adminVoucherService.createVoucher(req))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("Percentage discount cannot exceed 100");
        }
    }

    // ===============================================================
    // updateVoucher
    // ===============================================================
    @Nested
    @DisplayName("updateVoucher")
    class UpdateVoucher {

        @Test
        @DisplayName("AVO-03: quantity=3 < usedCount=5 -> 400, not saved")
        void updateVoucher_quantityBelowUsed_400() {
            when(voucherRepository.findById(1L)).thenReturn(Optional.of(existingVoucher(10, 5)));

            assertThatThrownBy(() -> adminVoucherService.updateVoucher(1L, updateRequest(3)))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("Quantity cannot be less than used count (5)");
            verify(voucherRepository, never()).save(any());
        }

        @Test
        @DisplayName("Boundary: quantity = usedCount -> allowed")
        void updateVoucher_quantityEqualsUsed_ok() {
            when(voucherRepository.findById(1L)).thenReturn(Optional.of(existingVoucher(10, 5)));
            when(voucherRepository.save(any(Voucher.class))).thenAnswer(inv -> inv.getArgument(0));

            VoucherResponse res = adminVoucherService.updateVoucher(1L, updateRequest(5));

            assertThat(res.quantity()).isEqualTo(5);
            assertThat(res.usedCount()).isEqualTo(5);
        }

        @Test
        @DisplayName("Voucher not found -> 404")
        void updateVoucher_notFound_404() {
            when(voucherRepository.findById(99L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> adminVoucherService.updateVoucher(99L, updateRequest(10)))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.NOT_FOUND));
        }
    }

    // ===============================================================
    // deleteVoucher
    // ===============================================================
    @Nested
    @DisplayName("deleteVoucher")
    class DeleteVoucher {

        @Test
        @DisplayName("AVO-04: Already used -> NOT deleted, deactivated (isActive=false)")
        void deleteVoucher_alreadyUsed_rejected() {
            Voucher used = existingVoucher(10, 3);
            when(voucherRepository.findById(1L)).thenReturn(Optional.of(used));

            adminVoucherService.deleteVoucher(1L);

            verify(voucherRepository, never()).delete(any());
            assertThat(used.getIsActive()).isFalse();
            assertThat(used.getUsedCount()).isEqualTo(3); // usage history preserved
        }

        @Test
        @DisplayName("AVO-05: Unused -> permanently deleted")
        void deleteVoucher_unused_deleted() {
            Voucher unused = existingVoucher(10, 0);
            when(voucherRepository.findById(1L)).thenReturn(Optional.of(unused));

            adminVoucherService.deleteVoucher(1L);

            verify(voucherRepository).delete(unused);
        }

        @Test
        @DisplayName("Voucher not found -> 404")
        void deleteVoucher_notFound_404() {
            when(voucherRepository.findById(99L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> adminVoucherService.deleteVoucher(99L))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.NOT_FOUND));
            verify(voucherRepository, never()).delete(any());
        }
    }
}
