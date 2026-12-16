package com.fitness.service.membership;

import com.fitness.config.PaymentProperties;
import com.fitness.dto.admin.AdminEnrollmentReportResponse;
import com.fitness.dto.membership.EnrollmentRequest;
import com.fitness.dto.membership.EnrollmentResponse;
import com.fitness.dto.payment.PaymentInfoResponse;
import com.fitness.dto.shop.ValidateVoucherResponse;
import com.fitness.model.*;
import com.fitness.repository.*;
import com.fitness.service.shop.VoucherService;
import com.fitness.service.payment.SePayPaymentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class PackageEnrollmentService {

    private final PackageEnrollmentRepository enrollmentRepository;
    private final UserRepository userRepository;
    private final PackageRepository packageRepository;
    private final TrainerRepository trainerRepository;
    private final VoucherService voucherService;
    private final SePayPaymentService sePayPaymentService;
    private final PaymentRepository paymentRepository;
    private final PaymentProperties paymentProperties;

    // 1. Enroll in a workout package (supports duration extension + Voucher + VietQR SePay / CASH pending at counter)
    @Transactional
    public EnrollmentResponse enrollPackage(String userEmail, EnrollmentRequest request) {
        return enrollPackage(userEmail, request, null);
    }

    /**
- Idempotent enrollment: same user + same Idempotency-Key -> returns the exact same enrollment & old QR code.
     */
    @Transactional
    public EnrollmentResponse enrollPackage(String userEmail, EnrollmentRequest request, String idempotencyKey) {
        User user = userRepository.findByLoginId(userEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User account not found"));

        if (idempotencyKey != null) {
            Optional<PackageEnrollment> existing =
                    enrollmentRepository.findByUserIdAndIdempotencyKey(user.getId(), idempotencyKey);
            if (existing.isPresent()) {
                return toResponse(existing.get(), findLatestPaymentInfo(existing.get().getId()));
            }
        }

        WorkoutPackage pkg = packageRepository.findById(request.packageId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Workout package not found with ID: " + request.packageId()));

        if (!Boolean.TRUE.equals(pkg.getIsActive())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This workout package is currently suspended from sale");
        }
        boolean isDayPass = (pkg.getDurationDays() != null && pkg.getDurationDays() > 0)
                || (pkg.getDurationMonths() != null && pkg.getDurationMonths() == 0);
        if (!isDayPass && (pkg.getDurationMonths() == null || pkg.getDurationMonths() <= 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid package duration");
        }

        Trainer trainer = null;
        if (request.trainerId() != null) {
            trainer = trainerRepository.findById(request.trainerId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Selected trainer not found"));
        }

        // Determine start date: if an ACTIVE package still exists, automatically extend from old_end_date + 1
        LocalDate requestedStart = request.startDate() != null ? request.startDate() : LocalDate.now();
        LocalDate latestActiveEnd = enrollmentRepository.findByUserId(user.getId()).stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE && e.getEndDate() != null)
                .map(PackageEnrollment::getEndDate)
                .filter(end -> !end.isBefore(LocalDate.now()))
                .max(Comparator.naturalOrder())
                .orElse(null);

        LocalDate start = (latestActiveEnd != null && !requestedStart.isAfter(latestActiveEnd))
                ? latestActiveEnd.plusDays(1)
                : requestedStart;
        LocalDate end;
        if (pkg.getDurationDays() != null && pkg.getDurationDays() > 0) {
            end = start.plusDays(Math.max(0, pkg.getDurationDays() - 1));
        } else if (pkg.getDurationMonths() != null && pkg.getDurationMonths() == 0) {
            end = start;
        } else {
            end = start.plusMonths(pkg.getDurationMonths());
        }

        // Calculate price & apply Voucher entirely on the Server (do not trust the amount sent by FE)
        BigDecimal subtotal = pkg.getPrice() != null ? pkg.getPrice() : BigDecimal.ZERO;
        BigDecimal discountAmount = BigDecimal.ZERO;
        String appliedVoucherCode = null;

        ValidateVoucherResponse voucherRes = voucherService.applyAndConsumeVoucher(
                request.voucherCode(), subtotal, "PACKAGE");
        if (voucherRes != null) {
            discountAmount = voucherRes.discountAmount();
            appliedVoucherCode = voucherRes.voucher().code();
        }
        BigDecimal finalPrice = subtotal.subtract(discountAmount).max(BigDecimal.ZERO);

        // Normalize paymentMethod: only use VIETQR or CASH (backward compatible TRANSFER -> VIETQR)
        String rawMethod = request.paymentMethod() != null ? request.paymentMethod().trim().toUpperCase(Locale.ROOT) : "VIETQR";
        String paymentMethod = "CASH".equals(rawMethod) ? "CASH" : "VIETQR";

        // Immediately set to ACTIVE only if finalPrice == 0; otherwise all are PENDING_PAYMENT awaiting payment
        EnrollmentStatus initialStatus = finalPrice.compareTo(BigDecimal.ZERO) == 0
                ? EnrollmentStatus.ACTIVE
                : EnrollmentStatus.PENDING_PAYMENT;

        int ptSessions = pkg.getPtSessions() != null ? Math.max(0, pkg.getPtSessions()) : 0;
        PackageEnrollment enrollment = PackageEnrollment.builder()
                .user(user)
                .idempotencyKey(idempotencyKey)
                .workoutPackage(pkg)
                .trainer(trainer)
                .subtotal(subtotal)
                .discountAmount(discountAmount)
                .voucherCode(appliedVoucherCode)
                .totalPrice(finalPrice)
                .paymentMethod(paymentMethod)
                .startDate(start)
                .endDate(end)
                .ptSessionsTotal(ptSessions)
                .ptSessionsRemaining(ptSessions)
                .status(initialStatus)
                .notes(request.notes())
                .build();

        PackageEnrollment saved = enrollmentRepository.save(enrollment);

        // If VIETQR and payment is required -> generate Payment(PENDING) record + qr.sepay.vn image
        PaymentInfoResponse paymentInfo = null;
        if ("VIETQR".equals(paymentMethod) && finalPrice.compareTo(BigDecimal.ZERO) > 0) {
            paymentInfo = sePayPaymentService.createVietQrPayment(user, "ENROLLMENT", saved.getId(), finalPrice, null);
        }

        return toResponse(saved, paymentInfo);
    }

    // 2. Get the list of workout packages the user has enrolled in
    @Transactional(readOnly = true)
    public List<EnrollmentResponse> getMyEnrollments(String userEmail) {
        User user = userRepository.findByLoginId(userEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User account not found"));

        return enrollmentRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(e -> toResponse(e, findLatestPaymentInfo(e.getId())))
                .toList();
    }

    // 3. Admin: Revenue report & enrollment search (ONLY counts ACTIVE & EXPIRED, excludes PENDING_PAYMENT & CANCELLED)
    @Transactional(readOnly = true)
    public AdminEnrollmentReportResponse getEnrollmentReport(String keyword) {
        List<PackageEnrollment> list = enrollmentRepository.searchEnrollments(keyword);

        BigDecimal totalRevenue = list.stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE || e.getStatus() == EnrollmentStatus.EXPIRED)
                .map(e -> e.getTotalPrice() != null ? e.getTotalPrice() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long activeCount = list.stream().filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE).count();
        long expiredCount = list.stream().filter(e -> e.getStatus() == EnrollmentStatus.EXPIRED).count();
        long cancelledCount = list.stream().filter(e -> e.getStatus() == EnrollmentStatus.CANCELLED).count();

        Map<Long, Payment> paymentMap = new HashMap<>();
        if (!list.isEmpty()) {
            List<Long> ids = list.stream().map(PackageEnrollment::getId).toList();
            String bankName = paymentProperties.getSepay().getBankName();
            for (Payment p : paymentRepository.findByRefTypeInAndRefIdIn(List.of("ENROLLMENT", "POS"), ids)) {
                paymentMap.merge(p.getRefId(), p, (a, b) ->
                        (b.getCreatedAt() != null && (a.getCreatedAt() == null || b.getCreatedAt().isAfter(a.getCreatedAt()))) ? b : a);
            }
            List<EnrollmentResponse> dtoList = list.stream()
                    .map(e -> {
                        Payment p = paymentMap.get(e.getId());
                        return toResponse(e, p != null ? PaymentInfoResponse.from(p, bankName) : null);
                    })
                    .toList();

            return new AdminEnrollmentReportResponse(
                    totalRevenue,
                    list.size(),
                    activeCount,
                    expiredCount,
                    cancelledCount,
                    dtoList
            );
        }

        return new AdminEnrollmentReportResponse(
                totalRevenue,
                list.size(),
                activeCount,
                expiredCount,
                cancelledCount,
                List.of()
        );
    }

    // 4. Admin / Receptionist: Update package enrollment status (supports confirming counter payment PENDING_PAYMENT -> ACTIVE)
    @Transactional
    public EnrollmentResponse updateStatus(Long id, EnrollmentStatus newStatus) {
        PackageEnrollment enrollment = enrollmentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Package enrollment not found with ID: " + id));

        EnrollmentStatus oldStatus = enrollment.getStatus();
        enrollment.setStatus(newStatus);
        PackageEnrollment saved = enrollmentRepository.save(enrollment);

        // When confirming payment collected at counter: PENDING_PAYMENT -> ACTIVE => record PAID in the payments table
        if (oldStatus == EnrollmentStatus.PENDING_PAYMENT && newStatus == EnrollmentStatus.ACTIVE) {
            var existingOpt = findLatestPaymentEntity(saved.getId());
            if (existingOpt.isPresent()) {
                Payment p = existingOpt.get();
                if (!"PAID".equals(p.getStatus())) {
                    p.setStatus("PAID");
                    p.setPaidAt(LocalDateTime.now());
                    paymentRepository.save(p);
                }
            } else {
                String method = saved.getPaymentMethod() != null ? saved.getPaymentMethod() : "CASH";
                sePayPaymentService.createImmediatePaidPayment(
                        saved.getUser(), "ENROLLMENT", saved.getId(), saved.getTotalPrice(), method, null);
            }
        }

        // When cancelling an enrollment awaiting payment => cancel PENDING Payment & release Voucher usage
        if (oldStatus == EnrollmentStatus.PENDING_PAYMENT && newStatus == EnrollmentStatus.CANCELLED) {
            findLatestPaymentEntity(saved.getId())
                    .ifPresent(p -> {
                        if ("PENDING".equals(p.getStatus())) {
                            p.setStatus("CANCELLED");
                            paymentRepository.save(p);
                        }
                    });
            voucherService.releaseVoucher(saved.getVoucherCode());
        }

        return toResponse(saved, findLatestPaymentInfo(saved.getId()));
    }

    private Optional<Payment> findLatestPaymentEntity(Long enrollmentId) {
        return paymentRepository.findTopByRefTypeAndRefIdOrderByCreatedAtDesc("ENROLLMENT", enrollmentId)
                .or(() -> paymentRepository.findTopByRefTypeAndRefIdOrderByCreatedAtDesc("POS", enrollmentId));
    }

    private PaymentInfoResponse findLatestPaymentInfo(Long enrollmentId) {
        return findLatestPaymentEntity(enrollmentId)
                .map(p -> PaymentInfoResponse.from(p, paymentProperties.getSepay().getBankName()))
                .orElse(null);
    }

    // Used when 2 requests with the same Idempotency-Key arrive concurrently (the later request hits a unique constraint)
    @Transactional(readOnly = true)
    public Optional<EnrollmentResponse> findByIdempotencyKey(String userEmail, String idempotencyKey) {
        if (idempotencyKey == null) return Optional.empty();
        return userRepository.findByLoginId(userEmail)
                .flatMap(u -> enrollmentRepository.findByUserIdAndIdempotencyKey(u.getId(), idempotencyKey))
                .map(e -> toResponse(e, findLatestPaymentInfo(e.getId())));
    }

    private EnrollmentResponse toResponse(PackageEnrollment e, PaymentInfoResponse paymentInfo) {
        WorkoutPackage pkg = e.getWorkoutPackage();
        return new EnrollmentResponse(
                e.getId(),
                pkg.getId(),
                pkg.getTitle(),
                e.getUser().getFullName(),
                e.getUser().getEmail(),
                e.getTotalPrice(),
                e.getStartDate(),
                e.getEndDate(),
                e.getStatus(),
                e.getNotes(),
                e.getCreatedAt(),
                e.getSubtotal(),
                e.getDiscountAmount(),
                e.getVoucherCode(),
                e.getPaymentMethod(),
                paymentInfo,
                pkg.getDurationMonths(),
                pkg.getScheduleDetails(),
                pkg.getBenefits()
        );
    }
}