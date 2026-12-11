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
    private VoucherRepository voucherRepository;   // giả lập, không chạm DB

    @InjectMocks
    private VoucherService voucherService;          // object thật đang được test

    // ---------------------------------------------------------------
    // Helper: tạo voucher "hợp lệ" mặc định, mỗi test chỉ sửa đúng 1 điểm
    // -> người đọc thấy ngay test đang kiểm tra điều kiện gì.
    // ---------------------------------------------------------------
    private static Voucher validVoucher() {
        return Voucher.builder()
                .id(1L)
                .code("SALE10")
                .title("Giảm 10%")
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
    @DisplayName("validateVoucher - mã không hợp lệ")
    class InvalidCases {

        @Test
        @DisplayName("VOU-01: mã rỗng -> invalid, không truy vấn DB")
        void validateVoucher_emptyCode_invalid() {
            // WHEN
            ValidateVoucherResponse res = voucherService.validateVoucher(request("   ", "500000", "ALL"));

            // THEN
            assertThat(res.valid()).isFalse();
            assertThat(res.message()).isEqualTo("Vui lòng nhập mã giảm giá.");
            assertThat(res.discountAmount()).isEqualByComparingTo("0");
            assertThat(res.finalAmount()).isEqualByComparingTo("500000");
            verify(voucherRepository, never()).findByCodeIgnoreCase(org.mockito.ArgumentMatchers.anyString());
        }

        @Test
        @DisplayName("VOU-02: mã không tồn tại -> invalid")
        void validateVoucher_notExist_invalid() {
            when(voucherRepository.findByCodeIgnoreCase("KHONGCO")).thenReturn(Optional.empty());

            ValidateVoucherResponse res = voucherService.validateVoucher(request("khongco", "500000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("không tồn tại trong hệ thống");
        }

        @Test
        @DisplayName("VOU-03: voucher đã hết hạn -> invalid")
        void validateVoucher_expired_invalid() {
            Voucher v = validVoucher();
            v.setExpiryDate(LocalDateTime.now().minusDays(1));
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("đã hết hạn sử dụng");
        }

        @Test
        @DisplayName("VOU-04: voucher chưa đến ngày áp dụng -> invalid")
        void validateVoucher_notStarted_invalid() {
            Voucher v = validVoucher();
            v.setStartDate(LocalDateTime.now().plusDays(1));
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("chưa đến thời gian áp dụng");
        }

        @Test
        @DisplayName("VOU-05: hết lượt sử dụng -> invalid")
        void validateVoucher_outOfQuantity_invalid() {
            Voucher v = validVoucher();
            v.setQuantity(10);
            v.setUsedCount(10);
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("đã hết lượt sử dụng");
        }

        @Test
        @DisplayName("VOU-06: đơn chưa đạt giá trị tối thiểu -> invalid")
        void validateVoucher_belowMinOrder_invalid() {
            Voucher v = validVoucher();
            v.setMinOrderValue(new BigDecimal("500000"));
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "300000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).startsWith("Đơn tối thiểu");
            assertThat(res.finalAmount()).isEqualByComparingTo("300000"); // không bị giảm
        }

        @Test
        @DisplayName("VOU-07: voucher chỉ cho PACKAGE nhưng áp cho PRODUCT -> invalid")
        void validateVoucher_wrongScope_invalid() {
            Voucher v = validVoucher();
            v.setScope("PACKAGE");
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "PRODUCT"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("chỉ áp dụng cho Gói tập Hội viên");
        }

        @Test
        @DisplayName("Voucher đang tạm ngưng -> invalid")
        void validateVoucher_inactive_invalid() {
            Voucher v = validVoucher();
            v.setIsActive(false);
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "ALL"));

            assertThat(res.valid()).isFalse();
            assertThat(res.message()).contains("tạm ngưng áp dụng");
        }
    }

    // ===============================================================
    // 2. Tính tiền giảm giá
    // ===============================================================
    @Nested
    @DisplayName("validateVoucher - tính tiền giảm")
    class DiscountCalculation {

        @Test
        @DisplayName("Giảm 10% đơn 500k -> giảm 50k, còn 450k")
        void validateVoucher_percent_discountCorrect() {
            givenVoucherInDb(validVoucher());

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "500000", "ALL"));

            assertThat(res.valid()).isTrue();
            assertThat(res.discountAmount()).isEqualByComparingTo("50000");
            assertThat(res.finalAmount()).isEqualByComparingTo("450000");
            assertThat(res.voucher().code()).isEqualTo("SALE10");
        }

        @Test
        @DisplayName("VOU-08: giảm 20% có trần 100k, đơn 1 triệu -> chỉ giảm 100k")
        void validateVoucher_percentWithCap_discountCapped() {
            Voucher v = validVoucher();
            v.setDiscountValue(new BigDecimal("20"));
            v.setMaxDiscount(new BigDecimal("100000"));
            givenVoucherInDb(v);

            ValidateVoucherResponse res = voucherService.validateVoucher(request("SALE10", "1000000", "ALL"));

            assertThat(res.valid()).isTrue();
            assertThat(res.discountAmount()).isEqualByComparingTo("100000"); // không phải 200k
            assertThat(res.finalAmount()).isEqualByComparingTo("900000");
        }

        @Test
        @DisplayName("VOU-09: giảm cố định 500k cho đơn 300k -> giảm tối đa 300k, không âm")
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
        @DisplayName("VOU-10: nhập mã chữ thường vẫn nhận")
        void validateVoucher_lowercaseCode_valid() {
            givenVoucherInDb(validVoucher());

            ValidateVoucherResponse res = voucherService.validateVoucher(request("  sale10 ", "500000", "ALL"));

            assertThat(res.valid()).isTrue();
        }
    }

    // ===============================================================
    // 3. Áp dụng + trừ lượt (applyAndConsumeVoucher)
    // ===============================================================
    @Nested
    @DisplayName("applyAndConsumeVoucher")
    class ApplyAndConsume {

        @Test
        @DisplayName("Không nhập mã -> trả null, không trừ lượt")
        void applyAndConsume_noCode_returnsNull() {
            assertThat(voucherService.applyAndConsumeVoucher(null, new BigDecimal("500000"), "ALL")).isNull();
            verify(voucherRepository, never()).incrementUsedCountIfAvailable(anyLong());
        }

        @Test
        @DisplayName("Mã hợp lệ -> trừ đúng 1 lượt")
        void applyAndConsume_valid_incrementsUsage() {
            givenVoucherInDb(validVoucher());
            when(voucherRepository.incrementUsedCountIfAvailable(1L)).thenReturn(1);

            ValidateVoucherResponse res = voucherService.applyAndConsumeVoucher("SALE10", new BigDecimal("500000"), "ALL");

            assertThat(res.valid()).isTrue();
            verify(voucherRepository).incrementUsedCountIfAvailable(1L);
        }

        @Test
        @DisplayName("Mã không hợp lệ -> 400, không trừ lượt")
        void applyAndConsume_invalid_throws400() {
            Voucher v = validVoucher();
            v.setExpiryDate(LocalDateTime.now().minusDays(1));
            givenVoucherInDb(v);

            assertThatThrownBy(() -> voucherService.applyAndConsumeVoucher("SALE10", new BigDecimal("500000"), "ALL"))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("đã hết hạn sử dụng");

            verify(voucherRepository, never()).incrementUsedCountIfAvailable(anyLong());
        }

        @Test
        @DisplayName("VOU-11: lượt cuối vừa bị người khác dùng -> 409")
        void applyAndConsume_lastSlotTaken_throws409() {
            givenVoucherInDb(validVoucher());
            when(voucherRepository.incrementUsedCountIfAvailable(1L)).thenReturn(0); // UPDATE không ảnh hưởng dòng nào

            assertThatThrownBy(() -> voucherService.applyAndConsumeVoucher("SALE10", new BigDecimal("500000"), "ALL"))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.CONFLICT))
                    .hasMessageContaining("vừa hết lượt sử dụng");
        }
    }

    // ===============================================================
    // 4. Hoàn lượt (releaseVoucher)
    // ===============================================================
    @Test
    @DisplayName("VOU-13: releaseVoucher gọi decrement với mã đã trim; mã rỗng thì bỏ qua")
    void releaseVoucher_trimsCode_andIgnoresBlank() {
        voucherService.releaseVoucher("  SALE10  ");
        voucherService.releaseVoucher("   ");
        voucherService.releaseVoucher(null);

        verify(voucherRepository).decrementUsedCount("SALE10");
        verify(voucherRepository, org.mockito.Mockito.times(1))
                .decrementUsedCount(org.mockito.ArgumentMatchers.anyString());
    }
}
