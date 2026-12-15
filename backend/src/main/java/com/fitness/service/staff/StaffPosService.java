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
        // 1. Identify the receptionist creating the invoice
        User staff = userRepository.findByLoginId(staffEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Receptionist information not found!"));

        // 2. Find or create a new member account
        ResolvedCustomer resolved = resolveOrCreateCustomer(request);
        User customer = resolved.user();

        // 3. Find workout package by ID
        WorkoutPackage pkg = packageRepository.findById(request.packageId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workout package not found with ID: " + request.packageId()));

        if (!Boolean.TRUE.equals(pkg.getIsActive())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This workout package is currently suspended from sale!");
        }

        // 4. Calculate validity duration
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

        // 5. Calculate financials & apply Voucher on the Server (DO NOT trust discountAmount/totalPrice from FE)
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

        // 6. Save workout package contract (PackageEnrollment)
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
                .notes(request.notes() != null && !request.notes().isBlank() ? request.notes() : "Registered at reception counter (POS)")
                .build();

        PackageEnrollment savedEnrollment = packageEnrollmentRepository.save(enrollment);

        // 7. Record payment into the payments table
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

        // 8. Auto check-in only when payment has been collected immediately (ACTIVE)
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
- Automatically identify customer:
- - Search by code FL-00012
- - Search by phone number
- - Or create a new User for walk-in customers (email null if not entered, random 8-character temporary password, mustChangePassword = true)
     */
    private ResolvedCustomer resolveOrCreateCustomer(PosSaleRequest request) {
        // 1. Try searching by memberCode (FL-00012 or 12)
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

        // 2. Try searching by phone number in the system (normalized 0xxxxxxxxx)
        String cleanPhone = PhoneNumbers.requireValid(request.customerPhone());
        var byPhone = userRepository.findByPhone(cleanPhone);
        if (byPhone.isPresent()) {
            User existing = byPhone.get();
            verifyPhoneAtDeskIfNeeded(existing);
            return new ResolvedCustomer(existing, false, null);
        }

        // 3. If no account exists: check optional email (do not generate fake @fitlife.local email)
        String email = null;
        if (request.customerEmail() != null && !request.customerEmail().isBlank()) {
            email = request.customerEmail().trim().toLowerCase(Locale.ROOT);
            var existingByEmail = userRepository.findByEmailIgnoreCase(email);
            if (existingByEmail.isPresent()) {
                User other = existingByEmail.get();
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Email " + email + " already belongs to member " + other.getFullName()
                                + " (FL-" + String.format("%05d", other.getId()) + "). Please enter the card code or check again."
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
        // Quick summary for Receptionist Dashboard
        LocalDate today = LocalDate.now();
        long todaySales = packageEnrollmentRepository.countByCreatedAtBetween(
                today.atStartOfDay(), today.atTime(23, 59, 59));
        return java.util.Map.of(
            "message", "Daily POS counter sales statistics",
            "date", today.toString(),
            "todaySalesCount", todaySales,
            "status", "ACTIVE"
        );
    }
}