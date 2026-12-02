package com.fitness.repository;

import com.fitness.model.Voucher;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Test các câu query của VoucherRepository trên PostgreSQL thật (Testcontainers).
 * Logic "không âm" (VOU-13) và "lọc voucher khả dụng" (VOU-14) nằm trong SQL/JPQL,
 * nên phải test với DB thật — mock không kiểm chứng được.
 *
 * - @DataJpaTest: chỉ dựng tầng JPA + Flyway, mỗi test tự rollback.
 * - replace = NONE: không cho Spring thay DB bằng H2.
 * - DB đã có voucher từ V2__seed_data.sql → luôn assert theo code, KHÔNG assert size.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Testcontainers
class VoucherRepositoryIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private VoucherRepository voucherRepository;

    // ---------------------------------------------------------------
    // Helper: voucher "hợp lệ" mặc định, code ngẫu nhiên để không đụng seed data.
    // Mỗi test chỉ sửa đúng 1 điểm qua tham số `customize`.
    // ---------------------------------------------------------------
    private Voucher saveVoucher(Consumer<Voucher> customize) {
        Voucher v = Voucher.builder()
                .code("IT" + UUID.randomUUID().toString().substring(0, 8).toUpperCase())
                .title("Voucher IT")
                .discountType(Voucher.DiscountType.PERCENT)
                .discountValue(new BigDecimal("10"))
                .minOrderValue(BigDecimal.ZERO)
                .quantity(100)
                .usedCount(0)
                .scope("ALL")
                .isActive(true)
                .startDate(LocalDateTime.now().minusDays(1))
                .expiryDate(LocalDateTime.now().plusDays(30))
                .build();
        customize.accept(v);
        return voucherRepository.saveAndFlush(v);
    }

    /** Đọc lại từ DB (UPDATE chạy thẳng xuống DB, object cũ trong biến không đổi). */
    private int usedCountInDb(Long id) {
        return voucherRepository.findById(id).orElseThrow().getUsedCount();
    }

    private List<String> availableCodes(String scope) {
        return voucherRepository.findAvailableVouchers(scope, LocalDateTime.now())
                .stream().map(Voucher::getCode).toList();
    }

    // ===============================================================
    // VOU-13: decrementUsedCount không bao giờ làm usedCount < 0
    // ===============================================================
    @Nested
    @DisplayName("VOU-13: decrementUsedCount")
    class DecrementUsedCount {

        @Test
        @DisplayName("usedCount=0 → không update, vẫn 0")
        void decrementUsedCount_atZero_staysZero() {
            Voucher v = saveVoucher(x -> x.setUsedCount(0));

            int updated = voucherRepository.decrementUsedCount(v.getCode());

            assertThat(updated).isZero();
            assertThat(usedCountInDb(v.getId())).isZero();
        }

        @Test
        @DisplayName("usedCount=2 → giảm còn 1")
        void decrementUsedCount_positive_decrementsByOne() {
            Voucher v = saveVoucher(x -> x.setUsedCount(2));

            int updated = voucherRepository.decrementUsedCount(v.getCode());

            assertThat(updated).isEqualTo(1);
            assertThat(usedCountInDb(v.getId())).isEqualTo(1);
        }

        @Test
        @DisplayName("usedCount=1, release 3 lần → dừng ở 0")
        void decrementUsedCount_calledManyTimes_stopsAtZero() {
            Voucher v = saveVoucher(x -> x.setUsedCount(1));

            int total = 0;
            for (int i = 0; i < 3; i++) {
                total += voucherRepository.decrementUsedCount(v.getCode());
            }

            assertThat(total).isEqualTo(1);
            assertThat(usedCountInDb(v.getId())).isZero();
        }

        @Test
        @DisplayName("Mã chữ thường vẫn khớp mã chữ hoa trong DB")
        void decrementUsedCount_lowercaseCode_matches() {
            Voucher v = saveVoucher(x -> x.setUsedCount(1));

            int updated = voucherRepository.decrementUsedCount(v.getCode().toLowerCase());

            assertThat(updated).isEqualTo(1);
            assertThat(usedCountInDb(v.getId())).isZero();
        }
    }

    // ===============================================================
    // VOU-14: findAvailableVouchers lọc bỏ voucher hết hạn / hết lượt / ...
    // ===============================================================
    @Nested
    @DisplayName("VOU-14: findAvailableVouchers")
    class FindAvailableVouchers {

        @Test
        @DisplayName("1 hợp lệ, 1 hết hạn, 1 hết lượt → chỉ trả voucher hợp lệ")
        void findAvailableVouchers_filtersExpiredAndFull() {
            Voucher valid   = saveVoucher(x -> { });
            Voucher expired = saveVoucher(x -> x.setExpiryDate(LocalDateTime.now().minusDays(1)));
            Voucher full    = saveVoucher(x -> { x.setQuantity(5); x.setUsedCount(5); });

            assertThat(availableCodes("ALL"))
                    .contains(valid.getCode())
                    .doesNotContain(expired.getCode(), full.getCode());
        }

        @Test
        @DisplayName("Inactive hoặc chưa đến ngày bắt đầu → bị loại")
        void findAvailableVouchers_inactiveOrNotStarted_excluded() {
            Voucher inactive   = saveVoucher(x -> x.setIsActive(false));
            Voucher notStarted = saveVoucher(x -> x.setStartDate(LocalDateTime.now().plusDays(1)));

            assertThat(availableCodes("ALL"))
                    .doesNotContain(inactive.getCode(), notStarted.getCode());
        }

        @Test
        @DisplayName("quantity=0 nghĩa là không giới hạn → vẫn khả dụng")
        void findAvailableVouchers_zeroQuantityIsUnlimited_included() {
            Voucher unlimited = saveVoucher(x -> { x.setQuantity(0); x.setUsedCount(999); });

            assertThat(availableCodes("ALL")).contains(unlimited.getCode());
        }

        @Test
        @DisplayName("Lọc PRODUCT → có PRODUCT + ALL, không có PACKAGE")
        void findAvailableVouchers_byScope_includesAllScope() {
            Voucher product = saveVoucher(x -> x.setScope("PRODUCT"));
            Voucher pkg     = saveVoucher(x -> x.setScope("PACKAGE"));
            Voucher all     = saveVoucher(x -> x.setScope("ALL"));

            assertThat(availableCodes("PRODUCT"))
                    .contains(product.getCode(), all.getCode())
                    .doesNotContain(pkg.getCode());
        }
    }
}
