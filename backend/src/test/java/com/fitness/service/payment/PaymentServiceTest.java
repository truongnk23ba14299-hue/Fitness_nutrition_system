package com.fitness.service.payment;

import com.fitness.config.PaymentProperties;
import com.fitness.dto.payment.PaymentHistoryResponse;
import com.fitness.model.*;
import com.fitness.repository.OrderRepository;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.PaymentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock private PaymentRepository paymentRepository;
    @Mock private PackageEnrollmentRepository packageEnrollmentRepository;
    @Mock private OrderRepository orderRepository;

    private PaymentService paymentService;

    @BeforeEach
    void setUp() {
        PaymentProperties properties = new PaymentProperties();
        properties.getSepay().setBankName("MB Bank");
        paymentService = new PaymentService(
                paymentRepository,
                packageEnrollmentRepository,
                orderRepository,
                properties
        );
    }

    @Test
    @DisplayName("PAY-31: getMyPaymentHistory chỉ truy vấn và trả về hóa đơn của chính user đang đăng nhập")
    void getMyPaymentHistory_returnsOnlyOwn() {
        User userA = User.builder().id(10L).fullName("User A").build();

        WorkoutPackage pkg = WorkoutPackage.builder().id(1L).title("Gói VIP 3 tháng").build();
        PackageEnrollment enrollmentA = PackageEnrollment.builder()
                .id(42L)
                .user(userA)
                .workoutPackage(pkg)
                .subtotal(new BigDecimal("1000000"))
                .discountAmount(new BigDecimal("100000"))
                .voucherCode("VIP10")
                .totalPrice(new BigDecimal("900000"))
                .build();

        Product whey = new Product();
        whey.setId(5L);
        whey.setName("Whey Isolate");
        Order orderA = new Order();
        orderA.setId(105L);
        orderA.setUser(userA);
        orderA.setSubtotal(new BigDecimal("250000"));
        orderA.setDiscountAmount(BigDecimal.ZERO);
        OrderItem item = new OrderItem();
        item.setProduct(whey);
        item.setProductName("Whey Isolate");
        item.setQuantity(1);
        item.setUnitPrice(new BigDecimal("250000"));
        item.setSubTotal(new BigDecimal("250000"));
        orderA.addItem(item);

        LocalDateTime now = LocalDateTime.now();
        Payment p1 = Payment.builder()
                .id(1L)
                .invoiceNo("INV-PKG-42")
                .paymentCode("FLPKG42")
                .user(userA)
                .refType("ENROLLMENT")
                .refId(42L)
                .amount(new BigDecimal("900000"))
                .method("VIETQR")
                .status("PAID")
                .paidAt(now)
                .createdAt(now.minusMinutes(5))
                .build();
        Payment p2 = Payment.builder()
                .id(2L)
                .invoiceNo("INV-ORD-105")
                .paymentCode("FLORD105")
                .user(userA)
                .refType("ORDER")
                .refId(105L)
                .amount(new BigDecimal("250000"))
                .method("VIETQR")
                .status("PENDING")
                .createdAt(now.minusHours(1))
                .expiresAt(now.plusMinutes(10))
                .build();

        when(packageEnrollmentRepository.findMyEnrollmentsWithPackage(10L)).thenReturn(List.of(enrollmentA));
        when(orderRepository.findByUserIdOrderByCreatedAtDesc(10L)).thenReturn(List.of(orderA));
        when(paymentRepository.findByUserIdOrderByCreatedAtDesc(10L)).thenReturn(List.of(p1, p2));

        List<PaymentHistoryResponse> result = paymentService.getMyPaymentHistory(userA);

        assertThat(result).hasSize(2);
        assertThat(result.get(0).getId()).isEqualTo("HD-42");
        assertThat(result.get(0).getVoucherCode()).isEqualTo("VIP10");
        assertThat(result.get(0).getStatus()).isEqualTo("PAID");
        assertThat(result.get(1).getId()).isEqualTo("DH-105");
        assertThat(result.get(1).getStatus()).isEqualTo("PENDING");

        verify(paymentRepository).findByUserIdOrderByCreatedAtDesc(10L);
        verify(paymentRepository, never()).findByUserIdOrderByCreatedAtDesc(20L);
    }

    @Test
    @DisplayName("PAY-32: user chưa có thanh toán hoặc user null -> trả về danh sách rỗng")
    void getMyPaymentHistory_empty_returnsEmptyList() {
        User user = User.builder().id(10L).build();
        when(packageEnrollmentRepository.findMyEnrollmentsWithPackage(10L)).thenReturn(List.of());
        when(orderRepository.findByUserIdOrderByCreatedAtDesc(10L)).thenReturn(List.of());
        when(paymentRepository.findByUserIdOrderByCreatedAtDesc(10L)).thenReturn(List.of());

        assertThat(paymentService.getMyPaymentHistory(user)).isEmpty();
        assertThat(paymentService.getMyPaymentHistory(null)).isEmpty();
    }
}
