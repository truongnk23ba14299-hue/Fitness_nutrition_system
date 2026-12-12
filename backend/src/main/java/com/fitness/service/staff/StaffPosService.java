package com.fitness.service.staff;

import com.fitness.dto.payment.PaymentInfoResponse;
import com.fitness.dto.staff.PosSaleRequest;
import com.fitness.dto.staff.PosSaleResponse;
import com.fitness.model.*;
import com.fitness.repository.*;
import com.fitness.service.util.PhoneNumbers;
import com.fitness.service.payment.SePayPaymentService;
import com.fitness.service.shop.VoucherService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Locale;

@Slf4j
@Service
@RequiredArgsConstructor
public class StaffPosService {

    private final UserRepository userRepository;
    private final PackageRepository packageRepository;
    private final PackageEnrollmentRepository packageEnrollmentRepository;
    private final CheckInRepository checkInRepository;
    private final PasswordEncoder passwordEncoder;
    private final VoucherService voucherService;
    private final SePayPaymentService sePayPaymentService;

    @Transactional
    public PosSaleResponse processPosSale(String staffEmail, PosSaleRequest request) {
        // 1. Xác định nhân viên lễ tân lập phiếu
        User staff = userRepository.findByLoginId(staffEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy thông tin lễ tân!"));

        // 2. Tìm hoặc tạo mới tài khoản hội viên
        ResolvedCustomer resolved = resolveOrCreateCustomer(request);
        User customer = resolved.user();

        // 3. Tìm gói tập theo ID
        WorkoutPackage pkg = packageRepository.findById(request.packageId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy gói tập với ID: " + request.packageId()));

        if (!Boolean.TRUE.equals(pkg.getIsActive())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Gói tập này hiện đang tạm ngưng mở bán!");
        }

        // 4. Tính toán thời hạn sử dụng
        LocalDate start = LocalDate.now();
        LocalDate end;
        if (pkg.getDurationDays() != null && pkg.getDurationDays() > 0) {
            end = start.plusDays(Math.max(0, pkg.getDurationDays() - 1));
        } else if (pkg.getId() == 1L || (pkg.getDurationMonths() != null && pkg.getDurationMonths() == 0)) {
            end = start;
        } else {
            int months = (pkg.getDurationMonths() != null && pkg.getDurationMonths() > 0) ? pkg.getDurationMonths() : 1;
            end = start.plusMonths(months);
        }

        // 5. Tính toán tài chính & áp Voucher tại Server (KHÔNG tin discountAmount/totalPrice từ FE)
        BigDecimal subtotal = pkg.getPrice() != null ? pkg.getPrice() : BigDecimal.ZERO;
        BigDecimal discount = BigDecimal.ZERO;
        String appliedVoucherCode = null;

        var voucherRes = voucherService.applyAndConsumeVoucher(request.voucherCode(), subtotal, "PACKAGE");
        if (voucherRes != null) {
            discount = voucherRes.discountAmount();
            appliedVoucherCode = voucherRes.voucher().code();
        }
        BigDecimal total = subtotal.subtract(discount).max(BigDecimal.ZERO);

        String rawMethod = (request.paymentMethod() != null && !request.paymentMethod().isBlank())
                ? request.paymentMethod().trim().toUpperCase(Locale.ROOT)
                : "CASH";
        String paymentMethod = switch (rawMethod) {
            case "CASH", "CARD" -> rawMethod;
            default -> "VIETQR";
        };
        boolean isVietQrPending = "VIETQR".equals(paymentMethod) && total.compareTo(BigDecimal.ZERO) > 0;

        // 6. Lưu hợp đồng gói tập (PackageEnrollment)
        int ptSessions = pkg.getPtSessions() != null ? Math.max(0, pkg.getPtSessions()) : 0;
        PackageEnrollment enrollment = PackageEnrollment.builder()
                .user(customer)
                .workoutPackage(pkg)
                .totalPrice(total)
                .subtotal(subtotal)
                .discountAmount(discount)
                .voucherCode(appliedVoucherCode)
                .paymentMethod(paymentMethod)
                .startDate(start)
                .endDate(end)
                .ptSessionsTotal(ptSessions)
                .ptSessionsRemaining(ptSessions)
                .status(isVietQrPending ? EnrollmentStatus.PENDING_PAYMENT : EnrollmentStatus.ACTIVE)
                .notes(request.notes() != null && !request.notes().isBlank() ? request.notes() : "Đăng ký tại quầy lễ tân (POS)")
                .build();

        PackageEnrollment savedEnrollment = packageEnrollmentRepository.save(enrollment);

        // 7. Ghi nhận thanh toán vào bảng payments
        PaymentInfoResponse paymentInfo = null;
        String invoiceCode;
        if (isVietQrPending) {
            paymentInfo = sePayPaymentService.createVietQrPayment(customer, "POS", savedEnrollment.getId(), total, staff);
            invoiceCode = paymentInfo.invoiceNo();
        } else {
            Payment paid = sePayPaymentService.createImmediatePaidPayment(
                    customer, "POS", savedEnrollment.getId(), total, paymentMethod, staff);
            invoiceCode = paid.getInvoiceNo();
        }

        // 8. Chỉ tự động check-in khi đã thu tiền ngay (ACTIVE)
        boolean isCheckedIn = false;
        if (!isVietQrPending && (Boolean.TRUE.equals(request.autoCheckIn()) || pkg.getId() == 1L)) {
            CheckIn checkIn = CheckIn.builder()
                    .user(customer)
                    .enrollment(savedEnrollment)
                    .method("MANUAL")
                    .staff(staff)
                    .checkedInAt(LocalDateTime.now())
                    .build();
            checkInRepository.save(checkIn);
            isCheckedIn = true;
        }

        String memberCode = String.format("FL-%05d", customer.getId());
        String loginIdentifier = (customer.getPhone() != null && !customer.getPhone().isBlank())
                ? customer.getPhone()
                : customer.getEmail();

        return PosSaleResponse.builder()
                .invoiceCode(invoiceCode)
                .enrollmentId(savedEnrollment.getId())
                .memberId(customer.getId())
                .memberCode(memberCode)
                .customerName(customer.getFullName())
                .customerPhone(customer.getPhone())
                .customerEmail(customer.getEmail())
                .packageId(pkg.getId())
                .packageTitle(pkg.getTitle())
                .subtotal(subtotal)
                .discountAmount(discount)
                .voucherCode(appliedVoucherCode)
                .totalAmount(total)
                .paymentMethod(paymentMethod)
                .startDate(start)
                .endDate(end)
                .status(savedEnrollment.getStatus())
                .notes(savedEnrollment.getNotes())
                .staffName(staff.getFullName())
                .isCheckedIn(isCheckedIn)
                .createdAt(savedEnrollment.getCreatedAt() != null ? savedEnrollment.getCreatedAt() : LocalDateTime.now())
                .payment(paymentInfo)
                .accountCreated(resolved.accountCreated())
                .loginIdentifier(loginIdentifier)
                .temporaryPassword(resolved.temporaryPassword())
                .build();
    }

    /**
     * Tự động nhận diện khách hàng:
     * - Tìm theo mã FL-00012
     * - Tìm theo số điện thoại
     * - Hoặc tạo User mới cho khách vãng lai (email null nếu không nhập, mật khẩu tạm ngẫu nhiên 8 ký tự, mustChangePassword = true)
     */
    private ResolvedCustomer resolveOrCreateCustomer(PosSaleRequest request) {
        // 1. Thử tìm theo memberCode (FL-00012 hoặc 12)
        if (request.memberCode() != null && !request.memberCode().isBlank()) {
            String raw = request.memberCode().trim().replaceAll("[^0-9]", "");
            if (!raw.isBlank()) {
                try {
                    Long searchId = Long.parseLong(raw);
                    var userOpt = userRepository.findById(searchId);
                    if (userOpt.isPresent()) {
                        User existing = userOpt.get();
                        verifyPhoneAtDeskIfNeeded(existing);
                        return new ResolvedCustomer(existing, false, null);
                    }
                } catch (NumberFormatException ignored) {}
            }
        }

        // 2. Thử tìm theo số điện thoại trong hệ thống (chuẩn hóa 0xxxxxxxxx)
        String cleanPhone = PhoneNumbers.requireValid(request.customerPhone());
        var byPhone = userRepository.findByPhone(cleanPhone);
        if (byPhone.isPresent()) {
            User existing = byPhone.get();
            verifyPhoneAtDeskIfNeeded(existing);
            return new ResolvedCustomer(existing, false, null);
        }

        // 3. Nếu chưa có tài khoản: kiểm tra email tùy chọn (không tạo email giả @fitlife.local)
        String email = null;
        if (request.customerEmail() != null && !request.customerEmail().isBlank()) {
            email = request.customerEmail().trim().toLowerCase(Locale.ROOT);
            var existingByEmail = userRepository.findByEmailIgnoreCase(email);
            if (existingByEmail.isPresent()) {
                User other = existingByEmail.get();
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Email " + email + " đã thuộc về hội viên " + other.getFullName()
                                + " (FL-" + String.format("%05d", other.getId()) + "). Vui lòng nhập mã thẻ hoặc kiểm tra lại."
                );
            }
        }

        String tempPassword = TempPasswords.generate();
        User newUser = User.builder()
                .fullName(request.customerName().trim())
                .phone(cleanPhone)
                .phoneVerified(true)
                .phoneVerifiedAt(LocalDateTime.now())
                .email(email)
                .password(passwordEncoder.encode(tempPassword))
                .mustChangePassword(true)
                .authProvider("POS")
                .role("ROLE_CLIENT")
                .status("ACTIVE")
                .build();

        return new ResolvedCustomer(userRepository.save(newUser), true, tempPassword);
    }

    private void verifyPhoneAtDeskIfNeeded(User user) {
        if (!user.hasVerifiedPhone() && user.getPhone() != null && !user.getPhone().isBlank()) {
            user.setPhoneVerified(true);
            user.setPhoneVerifiedAt(LocalDateTime.now());
            userRepository.save(user);
        }
    }

    private record ResolvedCustomer(User user, boolean accountCreated, String temporaryPassword) {}

    public java.util.Map<String, Object> getTodayPosSummary() {
        // Thống kê nhanh cho Dashboard Lễ tân
        LocalDate today = LocalDate.now();
        long todaySales = packageEnrollmentRepository.countByCreatedAtBetween(
                today.atStartOfDay(), today.atTime(23, 59, 59));
        return java.util.Map.of(
            "message", "Thống kê doanh số bán hàng tại quầy POS trong ngày",
            "date", today.toString(),
            "todaySalesCount", todaySales,
            "status", "ACTIVE"
        );
    }
}