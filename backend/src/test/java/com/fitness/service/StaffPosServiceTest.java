package com.fitness.service;

import com.fitness.dto.PaymentInfoResponse;
import com.fitness.dto.PosSaleRequest;
import com.fitness.dto.PosSaleResponse;
import com.fitness.dto.ValidateVoucherResponse;
import com.fitness.dto.VoucherResponse;
import com.fitness.model.CheckIn;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.PackageEnrollment;
import com.fitness.model.Payment;
import com.fitness.model.User;
import com.fitness.model.WorkoutPackage;
import com.fitness.repository.CheckInRepository;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.PackageRepository;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class StaffPosServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private PackageRepository packageRepository;
    @Mock private PackageEnrollmentRepository packageEnrollmentRepository;
    @Mock private CheckInRepository checkInRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private VoucherService voucherService;
    @Mock private SePayPaymentService sePayPaymentService;

    @InjectMocks
    private StaffPosService staffPosService;

    private User staff;
    private User member;
    private WorkoutPackage pkg;

    @BeforeEach
    void setUp() {
        staff = User.builder().id(99L).fullName("Staff POS").email("staff@gym.com").role("ROLE_STAFF").build();
        member = User.builder()
                .id(10L)
                .fullName("Hội viên POS")
                .email("member@gym.com")
                .phone("0901234567")
                .phoneVerified(true)
                .build();

        pkg = new WorkoutPackage();
        pkg.setId(2L);
        pkg.setTitle("Gói 1 Tháng");
        pkg.setPrice(new BigDecimal("500000"));
        pkg.setDurationMonths(1);
        pkg.setIsActive(true);

        when(userRepository.findByLoginId("staff@gym.com")).thenReturn(Optional.of(staff));
        when(userRepository.findById(10L)).thenReturn(Optional.of(member));
        when(userRepository.findByPhone("0901234567")).thenReturn(Optional.of(member));
        when(passwordEncoder.encode(anyString())).thenReturn("$2a$10$hashed");
        when(packageRepository.findById(2L)).thenReturn(Optional.of(pkg));
        when(packageEnrollmentRepository.save(any(PackageEnrollment.class))).thenAnswer(inv -> {
            PackageEnrollment e = inv.getArgument(0);
            e.setId(401L);
            return e;
        });
        when(sePayPaymentService.createImmediatePaidPayment(any(), eq("POS"), any(), any(), any(), any()))
                .thenReturn(Payment.builder().invoiceNo("INV-POS-001").build());
        when(sePayPaymentService.createVietQrPayment(any(), eq("POS"), any(), any(), any()))
                .thenReturn(PaymentInfoResponse.builder()
                        .invoiceNo("INV-POS-QR-001")
                        .paymentCode("PAY-POS-01")
                        .qrUrl("https://qr.sepay.vn/pos")
                        .build());
    }

    private static PosSaleRequest posReq(Long pkgId, String name, String phone, String memberCode,
                                         String method, String voucher, Boolean autoCheckIn) {
        return new PosSaleRequest(pkgId, name, phone, null, memberCode, method, voucher, null, null, null, autoCheckIn);
    }

    private static void assertStatus(Throwable ex, HttpStatus status) {
        assertThat(ex).isInstanceOf(ResponseStatusException.class);
        assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(status);
    }

    @Test
    @DisplayName("POS-01: processPosSale_cashExistingMember_activeAndAutoCheckedIn")
    void processPosSale_cashExistingMember_activeAndAutoCheckedIn() {
        PosSaleRequest req = posReq(2L, "Hội viên POS", "0901234567", "FL-00010", "CASH", null, true);

        PosSaleResponse res = staffPosService.processPosSale("staff@gym.com", req);

        assertThat(res.enrollmentId()).isEqualTo(401L);
        assertThat(res.status()).isEqualTo(EnrollmentStatus.ACTIVE);
        assertThat(res.isCheckedIn()).isTrue();
        verify(checkInRepository).save(any(CheckIn.class));
    }

    @Test
    @DisplayName("POS-02: processPosSale_walkInNewCustomer_createsAccountWithTempPassword")
    void processPosSale_walkInNewCustomer_createsAccountWithTempPassword() {
        when(userRepository.findByPhone("0988889999")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(55L);
            return u;
        });

        PosSaleRequest req = posReq(2L, "Khách Vãng Lai", "0988889999", null, "CASH", null, false);

        PosSaleResponse res = staffPosService.processPosSale("staff@gym.com", req);

        assertThat(res.accountCreated()).isTrue();
        assertThat(res.temporaryPassword()).isNotBlank();
        assertThat(res.memberCode()).isEqualTo("FL-00055");
    }

    @Test
    @DisplayName("POS-03: processPosSale_vietqr_pendingPaymentWithQr")
    void processPosSale_vietqr_pendingPaymentWithQr() {
        PosSaleRequest req = posReq(2L, "Hội viên POS", "0901234567", "FL-00010", "VIETQR", null, true);

        PosSaleResponse res = staffPosService.processPosSale("staff@gym.com", req);

        assertThat(res.status()).isEqualTo(EnrollmentStatus.PENDING_PAYMENT);
        assertThat(res.payment()).isNotNull();
        assertThat(res.payment().qrUrl()).contains("qr.sepay.vn");
        assertThat(res.isCheckedIn()).isFalse();
    }

    @Test
    @DisplayName("POS-04: processPosSale_inactivePackage_400")
    void processPosSale_inactivePackage_400() {
        pkg.setIsActive(false);
        PosSaleRequest req = posReq(2L, "Hội viên POS", "0901234567", "FL-00010", "CASH", null, false);

        assertThatThrownBy(() -> staffPosService.processPosSale("staff@gym.com", req))
                .satisfies(ex -> assertStatus(ex, HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("POS-05: processPosSale_withVoucher_discounted")
    void processPosSale_withVoucher_discounted() {
        VoucherResponse voucher = new VoucherResponse(1L, "POS50K", "Giảm 50k",
                null, null, null, null, null, null, null, null, null, null);
        when(voucherService.applyAndConsumeVoucher(eq("POS50K"), eq(new BigDecimal("500000")), eq("PACKAGE")))
                .thenReturn(ValidateVoucherResponse.success("OK",
                        new BigDecimal("50000"), new BigDecimal("450000"), voucher));

        PosSaleRequest req = posReq(2L, "Hội viên POS", "0901234567", "FL-00010", "CASH", "POS50K", false);

        PosSaleResponse res = staffPosService.processPosSale("staff@gym.com", req);

        assertThat(res.totalAmount()).isEqualByComparingTo("450000");
        verify(voucherService).applyAndConsumeVoucher("POS50K", new BigDecimal("500000"), "PACKAGE");
    }

    @Test
    @DisplayName("POS-06: getTodayPosSummary_returnsTodayCount")
    void getTodayPosSummary_returnsTodayCount() {
        when(packageEnrollmentRepository.countByCreatedAtBetween(any(), any())).thenReturn(7L);

        Map<String, Object> summary = staffPosService.getTodayPosSummary();

        assertThat(summary.get("todaySalesCount")).isEqualTo(7L);
        assertThat(summary.get("date")).isEqualTo(LocalDate.now().toString());
    }
}