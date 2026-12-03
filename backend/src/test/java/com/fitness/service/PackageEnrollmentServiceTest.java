package com.fitness.service;

import com.fitness.config.PaymentProperties;
import com.fitness.dto.EnrollmentRequest;
import com.fitness.dto.EnrollmentResponse;
import com.fitness.dto.PaymentInfoResponse;
import com.fitness.dto.ValidateVoucherResponse;
import com.fitness.dto.VoucherResponse;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.PackageEnrollment;
import com.fitness.model.User;
import com.fitness.model.WorkoutPackage;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.PackageRepository;
import com.fitness.repository.PaymentRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PackageEnrollmentServiceTest {

    @Mock private PackageEnrollmentRepository enrollmentRepository;
    @Mock private UserRepository userRepository;
    @Mock private PackageRepository packageRepository;
    @Mock private TrainerRepository trainerRepository;
    @Mock private VoucherService voucherService;
    @Mock private SePayPaymentService sePayPaymentService;
    @Mock private PaymentRepository paymentRepository;
    @Spy  private PaymentProperties paymentProperties = new PaymentProperties();

    @InjectMocks
    private PackageEnrollmentService enrollmentService;

    private User user;
    private WorkoutPackage validPkg;

    @BeforeEach
    void setUp() {
        user = User.builder().id(1L).fullName("Hội viên A").email("member@gym.com").build();

        validPkg = new WorkoutPackage();
        validPkg.setId(2L);
        validPkg.setTitle("Gói 1 Tháng");
        validPkg.setPrice(new BigDecimal("500000"));
        validPkg.setDurationMonths(1);
        validPkg.setIsActive(true);

        when(userRepository.findByLoginId("member@gym.com")).thenReturn(Optional.of(user));
        when(enrollmentRepository.findByUserId(1L)).thenReturn(List.of());
        when(enrollmentRepository.save(any(PackageEnrollment.class))).thenAnswer(inv -> {
            PackageEnrollment e = inv.getArgument(0);
            if (e.getId() == null) e.setId(100L);
            return e;
        });
        when(sePayPaymentService.createVietQrPayment(any(), eq("ENROLLMENT"), any(), any(), isNull()))
                .thenReturn(PaymentInfoResponse.builder()
                        .paymentCode("PAY-ENR-01")
                        .qrUrl("https://qr.sepay.vn/img?acc=123")
                        .build());
    }

    private static EnrollmentRequest req(Long pkgId, LocalDate startDate, Long trainerId, String method, String voucher) {
        return new EnrollmentRequest(pkgId, startDate, trainerId, null, method, voucher, null, null);
    }

    private static void assertStatus(Throwable ex, HttpStatus status) {
        assertThat(ex).isInstanceOf(ResponseStatusException.class);
        assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(status);
    }

    @Test
    @DisplayName("ENR-01: enrollPackage_userNotFound_404")
    void enrollPackage_userNotFound_404() {
        when(userRepository.findByLoginId("notfound@gym.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> enrollmentService.enrollPackage("notfound@gym.com", req(2L, null, null, "VIETQR", null)))
                .satisfies(ex -> assertStatus(ex, HttpStatus.NOT_FOUND))
                .hasMessageContaining("Không tìm thấy tài khoản người dùng");
    }

    @Test
    @DisplayName("ENR-02: enrollPackage_packageNotFound_404")
    void enrollPackage_packageNotFound_404() {
        when(packageRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> enrollmentService.enrollPackage("member@gym.com", req(999L, null, null, "VIETQR", null)))
                .satisfies(ex -> assertStatus(ex, HttpStatus.NOT_FOUND))
                .hasMessageContaining("Không tìm thấy gói tập với ID");
    }

    @Test
    @DisplayName("ENR-03: enrollPackage_packageSuspended_400")
    void enrollPackage_packageSuspended_400() {
        validPkg.setIsActive(false);
        when(packageRepository.findById(2L)).thenReturn(Optional.of(validPkg));

        assertThatThrownBy(() -> enrollmentService.enrollPackage("member@gym.com", req(2L, null, null, "VIETQR", null)))
                .satisfies(ex -> assertStatus(ex, HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Gói tập này hiện đang tạm ngưng mở bán");
    }

    @Test
    @DisplayName("ENR-04: enrollPackage_invalidDuration_400")
    void enrollPackage_invalidDuration_400() {
        validPkg.setDurationMonths(-1);
        validPkg.setDurationDays(null);
        when(packageRepository.findById(2L)).thenReturn(Optional.of(validPkg));

        assertThatThrownBy(() -> enrollmentService.enrollPackage("member@gym.com", req(2L, null, null, "VIETQR", null)))
                .satisfies(ex -> assertStatus(ex, HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Thời hạn gói tập không hợp lệ");
    }

    @Test
    @DisplayName("ENR-05: enrollPackage_trainerNotFound_404")
    void enrollPackage_trainerNotFound_404() {
        when(packageRepository.findById(2L)).thenReturn(Optional.of(validPkg));
        when(trainerRepository.findById(888L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> enrollmentService.enrollPackage("member@gym.com", req(2L, null, 888L, "VIETQR", null)))
                .satisfies(ex -> assertStatus(ex, HttpStatus.NOT_FOUND))
                .hasMessageContaining("Không tìm thấy huấn luyện viên đã chọn");
    }

    @Test
    @DisplayName("ENR-06: enrollPackage_valid_pendingPaymentWithQr")
    void enrollPackage_valid_pendingPaymentWithQr() {
        when(packageRepository.findById(2L)).thenReturn(Optional.of(validPkg));
        LocalDate start = LocalDate.now();

        EnrollmentResponse res = enrollmentService.enrollPackage("member@gym.com", req(2L, start, null, "VIETQR", null));

        assertThat(res.status()).isEqualTo(EnrollmentStatus.PENDING_PAYMENT);
        assertThat(res.startDate()).isEqualTo(start);
        assertThat(res.endDate()).isEqualTo(start.plusMonths(1));
        assertThat(res.payment()).isNotNull();
        assertThat(res.payment().qrUrl()).contains("qr.sepay.vn");
    }

    @Test
    @DisplayName("ENR-07: enrollPackage_withVoucher_priceDiscountedAndConsumed")
    void enrollPackage_withVoucher_priceDiscountedAndConsumed() {
        when(packageRepository.findById(2L)).thenReturn(Optional.of(validPkg));
        VoucherResponse voucher = new VoucherResponse(1L, "GYM100K", "Giảm 100k",
                null, null, null, null, null, null, null, null, null, null);
        when(voucherService.applyAndConsumeVoucher(eq("GYM100K"), eq(new BigDecimal("500000")), eq("PACKAGE")))
                .thenReturn(ValidateVoucherResponse.success("OK",
                        new BigDecimal("100000"), new BigDecimal("400000"), voucher));

        EnrollmentResponse res = enrollmentService.enrollPackage("member@gym.com", req(2L, null, null, "VIETQR", "GYM100K"));

        assertThat(res.discountAmount()).isEqualByComparingTo("100000");
        assertThat(res.totalPrice()).isEqualByComparingTo("400000");
        verify(voucherService, times(1)).applyAndConsumeVoucher("GYM100K", new BigDecimal("500000"), "PACKAGE");
    }

    @Test
    @DisplayName("ENR-08: enrollPackage_sameIdempotencyKey_returnsExisting")
    void enrollPackage_sameIdempotencyKey_returnsExisting() {
        PackageEnrollment existing = PackageEnrollment.builder()
                .id(77L)
                .user(user)
                .workoutPackage(validPkg)
                .totalPrice(new BigDecimal("400000"))
                .status(EnrollmentStatus.PENDING_PAYMENT)
                .build();
        when(enrollmentRepository.findByUserIdAndIdempotencyKey(1L, "idem-key-1"))
                .thenReturn(Optional.of(existing));

        EnrollmentResponse res = enrollmentService.enrollPackage(
                "member@gym.com", req(2L, null, null, "VIETQR", "GYM100K"), "idem-key-1");

        assertThat(res.enrollmentId()).isEqualTo(77L);
        verify(enrollmentRepository, never()).save(any());
        verify(voucherService, never()).applyAndConsumeVoucher(any(), any(), any());
    }

    @Test
    @DisplayName("ENR-09: enrollPackage_concurrentSameKey_oneRecord")
    void enrollPackage_concurrentSameKey_oneRecord() throws Exception {
        when(packageRepository.findById(2L)).thenReturn(Optional.of(validPkg));
        AtomicReference<PackageEnrollment> stored = new AtomicReference<>();
        when(enrollmentRepository.findByUserIdAndIdempotencyKey(1L, "concurrent-key"))
                .thenAnswer(inv -> Optional.ofNullable(stored.get()));
        when(enrollmentRepository.save(any(PackageEnrollment.class))).thenAnswer(inv -> {
            PackageEnrollment e = inv.getArgument(0);
            if (e.getId() == null) e.setId(101L);
            stored.compareAndSet(null, e);
            return stored.get();
        });

        ExecutorService pool = Executors.newFixedThreadPool(2);
        Callable<EnrollmentResponse> task = () -> enrollmentService.enrollPackage(
                "member@gym.com", req(2L, null, null, "VIETQR", null), "concurrent-key");

        Future<EnrollmentResponse> f1 = pool.submit(task);
        Future<EnrollmentResponse> f2 = pool.submit(task);
        EnrollmentResponse r1 = f1.get();
        EnrollmentResponse r2 = f2.get();
        pool.shutdown();

        assertThat(r1.enrollmentId()).isEqualTo(101L);
        assertThat(r2.enrollmentId()).isEqualTo(101L);
    }

    @Test
    @DisplayName("ENR-10: updateStatus_notFound_404")
    void updateStatus_notFound_404() {
        when(enrollmentRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> enrollmentService.updateStatus(999L, EnrollmentStatus.ACTIVE))
                .satisfies(ex -> assertStatus(ex, HttpStatus.NOT_FOUND))
                .hasMessageContaining("Không tìm thấy lượt đăng ký gói tập với ID");
    }
}