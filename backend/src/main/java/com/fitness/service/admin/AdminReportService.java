package com.fitness.service.admin;

import com.fitness.dto.admin.AdminDashboardSummaryResponse;
import com.fitness.dto.admin.RevenueReportResponse;
import com.fitness.dto.admin.RevenueReportResponse.RevenueDataPoint;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.Order;
import com.fitness.model.Order.OrderStatus;
import com.fitness.model.PackageEnrollment;
import com.fitness.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
@RequiredArgsConstructor
public class AdminReportService {

    private final PackageEnrollmentRepository enrollmentRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final PackageRepository packageRepository;
    private final ProductRepository productRepository;
    private final BookingRepository bookingRepository;
    private final CheckInRepository checkInRepository;

    // 1. GET /api/admin/dashboard/summary (API #51)
    @Transactional(readOnly = true)
    public AdminDashboardSummaryResponse getDashboardSummary() {
        var allUsers = userRepository.findAll();
        long totalMembers = allUsers.stream().filter(u -> "ROLE_CLIENT".equalsIgnoreCase(u.getRole()) || "CLIENT".equalsIgnoreCase(u.getRole())).count();
        long totalTrainers = allUsers.stream().filter(u -> "ROLE_TRAINER".equalsIgnoreCase(u.getRole()) || "TRAINER".equalsIgnoreCase(u.getRole())).count();

        long activeMembers = enrollmentRepository.findByStatus(EnrollmentStatus.ACTIVE).stream()
                .filter(e -> e.getEndDate() != null && !e.getEndDate().isBefore(LocalDate.now()))
                .map(e -> e.getUser().getId())
                .distinct()
                .count();

        long totalPackages = packageRepository.count();
        long totalProducts = productRepository.count();
        long totalOrders = orderRepository.count();
        long totalBookings = bookingRepository.count();

        // Check-in hôm nay
        LocalDateTime startOfDay = LocalDate.now().atStartOfDay();
        LocalDateTime endOfDay = LocalDate.now().atTime(23, 59, 59);
        long todayCheckIns = checkInRepository.findByCheckedInAtBetween(startOfDay, endOfDay).size();

        // Doanh thu gói tập (chỉ tính ACTIVE & EXPIRED, loại PENDING_PAYMENT và CANCELLED)
        var enrollments = enrollmentRepository.findAll();
        BigDecimal packageRev = enrollments.stream()
                .filter(this::isPaidEnrollment)
                .map(e -> e.getTotalPrice() != null ? e.getTotalPrice() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // Doanh thu shop (loại CANCELLED và đơn VIETQR chưa PAID)
        var orders = orderRepository.findAll();
        BigDecimal productRev = orders.stream()
                .filter(this::isCountableOrder)
                .map(o -> o.getTotalAmount() != null ? o.getTotalAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalRevenue = packageRev.add(productRev);

        // Doanh thu hôm nay
        BigDecimal todayPackageRev = enrollments.stream()
                .filter(this::isPaidEnrollment)
                .filter(e -> e.getCreatedAt() != null && e.getCreatedAt().toLocalDate().isEqual(LocalDate.now()))
                .map(e -> e.getTotalPrice() != null ? e.getTotalPrice() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal todayProductRev = orders.stream()
                .filter(this::isCountableOrder)
                .filter(o -> o.getCreatedAt() != null && o.getCreatedAt().toLocalDate().isEqual(LocalDate.now()))
                .map(o -> o.getTotalAmount() != null ? o.getTotalAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal todayRevenue = todayPackageRev.add(todayProductRev);

        return AdminDashboardSummaryResponse.builder()
                .totalMembers(totalMembers)
                .activeMembers(activeMembers)
                .totalTrainers(totalTrainers)
                .totalPackages(totalPackages)
                .totalProducts(totalProducts)
                .totalOrders(totalOrders)
                .totalBookings(totalBookings)
                .todayCheckIns(todayCheckIns)
                .totalRevenue(totalRevenue)
                .todayRevenue(todayRevenue)
                .build();
    }

    // 2. GET /api/admin/reports/revenue (API #50)
    @Transactional(readOnly = true)
    public RevenueReportResponse getRevenueReport(LocalDate from, LocalDate to, String groupBy) {
        var enrollments = enrollmentRepository.findAll().stream()
                .filter(this::isPaidEnrollment)
                .filter(e -> e.getCreatedAt() != null)
                .filter(e -> from == null || !e.getCreatedAt().toLocalDate().isBefore(from))
                .filter(e -> to == null || !e.getCreatedAt().toLocalDate().isAfter(to))
                .toList();

        var orders = orderRepository.findAll().stream()
                .filter(this::isCountableOrder)
                .filter(o -> o.getCreatedAt() != null)
                .filter(o -> from == null || !o.getCreatedAt().toLocalDate().isBefore(from))
                .filter(o -> to == null || !o.getCreatedAt().toLocalDate().isAfter(to))
                .toList();

        BigDecimal packageTotal = enrollments.stream()
                .map(e -> e.getTotalPrice() != null ? e.getTotalPrice() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal productTotal = orders.stream()
                .map(o -> o.getTotalAmount() != null ? o.getTotalAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal grandTotal = packageTotal.add(productTotal);

        // Gom nhóm theo tháng (sắp xếp chuẩn theo YearMonth, hiển thị "MM/yyyy")
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("MM/yyyy");
        Map<YearMonth, BigDecimal> packageByMonth = new TreeMap<>();
        Map<YearMonth, BigDecimal> productByMonth = new TreeMap<>();

        for (PackageEnrollment e : enrollments) {
            YearMonth ym = YearMonth.from(e.getCreatedAt());
            BigDecimal val = e.getTotalPrice() != null ? e.getTotalPrice() : BigDecimal.ZERO;
            packageByMonth.merge(ym, val, BigDecimal::add);
        }

        for (Order o : orders) {
            YearMonth ym = YearMonth.from(o.getCreatedAt());
            BigDecimal val = o.getTotalAmount() != null ? o.getTotalAmount() : BigDecimal.ZERO;
            productByMonth.merge(ym, val, BigDecimal::add);
        }

        Set<YearMonth> allPeriods = new TreeSet<>(packageByMonth.keySet());
        allPeriods.addAll(productByMonth.keySet());

        List<RevenueDataPoint> points = new ArrayList<>();
        for (YearMonth ym : allPeriods) {
            BigDecimal pkg = packageByMonth.getOrDefault(ym, BigDecimal.ZERO);
            BigDecimal prd = productByMonth.getOrDefault(ym, BigDecimal.ZERO);
            points.add(new RevenueDataPoint(ym.format(formatter), pkg, prd, pkg.add(prd)));
        }

        return RevenueReportResponse.builder()
                .totalRevenue(grandTotal)
                .packageRevenue(packageTotal)
                .productRevenue(productTotal)
                .totalEnrollments(enrollments.size())
                .totalOrders(orders.size())
                .dataPoints(points)
                .build();
    }

    private boolean isPaidEnrollment(PackageEnrollment e) {
        return e.getStatus() == EnrollmentStatus.ACTIVE || e.getStatus() == EnrollmentStatus.EXPIRED;
    }

    private boolean isCountableOrder(Order o) {
        if (o.getOrderStatus() == OrderStatus.CANCELLED) return false;
        // Đơn VIETQR chỉ tính doanh thu sau khi Webhook xác nhận PAID
        if ("VIETQR".equalsIgnoreCase(o.getPaymentMethod())) {
            return o.getPaymentStatus() == Order.PaymentStatus.PAID;
        }
        return true;
    }
}