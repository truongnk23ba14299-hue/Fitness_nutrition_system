package com.fitness.service.admin;

import com.fitness.exception.ResourceNotFoundException;
import com.fitness.dto.admin.AdminOrderResponse;
import com.fitness.model.Order;
import com.fitness.model.OrderItem;
import com.fitness.model.Payment;
import com.fitness.model.Product;
import com.fitness.model.User;
import com.fitness.repository.OrderRepository;
import com.fitness.repository.PaymentRepository;
import com.fitness.repository.ProductRepository;
import com.fitness.service.payment.SePayPaymentService;
import com.fitness.service.shop.VoucherService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT) // stub save() dùng chung ở @BeforeEach
class AdminOrderServiceTest {

    @Mock private OrderRepository orderRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private ProductRepository productRepository;
    @Mock private SePayPaymentService sePayPaymentService;
    @Mock private VoucherService voucherService;

    @InjectMocks
    private AdminOrderService adminOrderService;

    private Product product;

    @BeforeEach
    void setUp() {
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        product = new Product();
        product.setId(7L);
        product.setName("Whey");
        product.setPrice(new BigDecimal("100000"));
        product.setStockQuantity(8);
        product.setProductStatus(Product.ProductStatus.ACTIVE);
    }

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    /** Đơn có 1 dòng: 2 x product, đang ở trạng thái `status`, đã lưu trong DB với id=10 */
    private Order givenOrder(Order.OrderStatus status, Order.PaymentStatus paymentStatus, String voucher) {
        Order o = new Order();
        o.setId(10L);
        o.setUser(User.builder().id(1L).fullName("Nguyễn Văn A").email("a@x.com").build());
        o.setTotalAmount(new BigDecimal("200000"));
        o.setPaymentMethod("VIETQR");
        o.setOrderStatus(status);
        o.setPaymentStatus(paymentStatus);
        o.setVoucherCode(voucher);

        OrderItem item = new OrderItem();
        item.setProduct(product);
        item.setProductName(product.getName());
        item.setQuantity(2);
        item.setUnitPrice(product.getPrice());
        item.setSubTotal(new BigDecimal("200000"));
        o.addItem(item);

        when(orderRepository.findByIdForUpdate(10L)).thenReturn(Optional.of(o));
        return o;
    }

    private Payment givenLatestPayment(String status) {
        Payment p = new Payment();
        p.setId(50L);
        p.setStatus(status);
        when(paymentRepository.findTopByRefTypeAndRefIdOrderByCreatedAtDesc("ORDER", 10L))
                .thenReturn(Optional.of(p));
        return p;
    }

    // ===============================================================
    // Chuyển trạng thái hợp lệ / không hợp lệ
    // ===============================================================
    @Nested
    @DisplayName("updateOrderStatus: luồng trạng thái")
    class Transitions {

        @Test
        @DisplayName("AOR-01: PENDING → CONFIRMED thành công")
        void updateOrderStatus_validTransition_ok() {
            givenOrder(Order.OrderStatus.PENDING, Order.PaymentStatus.PENDING, null);

            AdminOrderResponse res = adminOrderService.updateOrderStatus(10L, Order.OrderStatus.CONFIRMED);

            assertThat(res.status()).isEqualTo(Order.OrderStatus.CONFIRMED);
            verify(orderRepository).save(any(Order.class));
            verify(voucherService, never()).releaseVoucher(anyString());
            assertThat(product.getStockQuantity()).isEqualTo(8); // không đụng kho
        }

        @ParameterizedTest(name = "AOR-01: {0} → {1}")
        @CsvSource({"PENDING,CONFIRMED", "CONFIRMED,SHIPPING", "SHIPPING,DELIVERED",
                    "SHIPPING,COMPLETED", "DELIVERED,COMPLETED", "CONFIRMED,CANCELLED"})
        @DisplayName("AOR-01: toàn bộ các bước chuyển hợp lệ")
        void updateOrderStatus_allValidTransitions_ok(Order.OrderStatus from, Order.OrderStatus to) {
            givenOrder(from, Order.PaymentStatus.PAID, null);

            AdminOrderResponse res = adminOrderService.updateOrderStatus(10L, to);

            assertThat(res.status()).isEqualTo(to);
        }

        @Test
        @DisplayName("AOR-02: COMPLETED → PENDING → lỗi 400 (IllegalArgumentException)")
        void updateOrderStatus_invalidTransition_rejected() {
            Order order = givenOrder(Order.OrderStatus.COMPLETED, Order.PaymentStatus.PAID, null);

            assertThatThrownBy(() -> adminOrderService.updateOrderStatus(10L, Order.OrderStatus.PENDING))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("Không thể chuyển đơn hàng về PENDING");
            assertThat(order.getOrderStatus()).isEqualTo(Order.OrderStatus.COMPLETED);
            verify(orderRepository, never()).save(any());
        }

        @ParameterizedTest(name = "AOR-02: {0} → {1} bị từ chối")
        @CsvSource({"PENDING,SHIPPING", "PENDING,COMPLETED", "CONFIRMED,DELIVERED",
                    "COMPLETED,CANCELLED", "SHIPPING,CANCELLED", "CANCELLED,CONFIRMED"})
        @DisplayName("AOR-02: các bước nhảy cóc / đi lùi bị từ chối, kho & voucher không đổi")
        void updateOrderStatus_otherInvalidTransitions_rejected(Order.OrderStatus from, Order.OrderStatus to) {
            Order order = givenOrder(from, Order.PaymentStatus.PAID, "SALE10");

            assertThatThrownBy(() -> adminOrderService.updateOrderStatus(10L, to))
                    .isInstanceOf(IllegalArgumentException.class);
            assertThat(order.getOrderStatus()).isEqualTo(from);
            assertThat(product.getStockQuantity()).isEqualTo(8);
            verify(voucherService, never()).releaseVoucher(anyString());
            verify(orderRepository, never()).save(any());
        }

        @Test
        @DisplayName("Đổi sang đúng trạng thái hiện tại → 400")
        void updateOrderStatus_sameStatus_rejected() {
            givenOrder(Order.OrderStatus.CONFIRMED, Order.PaymentStatus.PAID, null);

            assertThatThrownBy(() -> adminOrderService.updateOrderStatus(10L, Order.OrderStatus.CONFIRMED))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("đã ở trạng thái");
        }

        @Test
        @DisplayName("COMPLETED đơn COD chưa có payment → tạo payment PAID, đơn PAID")
        void updateOrderStatus_completeUnpaidCod_createsPaidPayment() {
            Order order = givenOrder(Order.OrderStatus.DELIVERED, Order.PaymentStatus.UNPAID, null);
            order.setPaymentMethod("COD");
            when(paymentRepository.findTopByRefTypeAndRefIdOrderByCreatedAtDesc("ORDER", 10L))
                    .thenReturn(Optional.empty());

            AdminOrderResponse res = adminOrderService.updateOrderStatus(10L, Order.OrderStatus.COMPLETED);

            assertThat(res.paymentStatus()).isEqualTo(Order.PaymentStatus.PAID);
            verify(sePayPaymentService).createImmediatePaidPayment(
                    eq(order.getUser()), eq("ORDER"), eq(10L), eq(new BigDecimal("200000")), eq("COD"), isNull());
        }
    }

    // ===============================================================
    // Hủy đơn
    // ===============================================================
    @Nested
    @DisplayName("updateOrderStatus: hủy đơn")
    class Cancel {

        @Test
        @DisplayName("AOR-03: PENDING → CANCELLED: hoàn kho, payment CANCELLED, hoàn voucher")
        void updateOrderStatus_cancel_restoresStockAndCancelsPayment() {
            Order order = givenOrder(Order.OrderStatus.PENDING, Order.PaymentStatus.PENDING, "SALE10");
            Payment payment = givenLatestPayment("PENDING");

            AdminOrderResponse res = adminOrderService.updateOrderStatus(10L, Order.OrderStatus.CANCELLED);

            assertThat(res.status()).isEqualTo(Order.OrderStatus.CANCELLED);
            assertThat(product.getStockQuantity()).isEqualTo(10);            // 8 + 2
            assertThat(payment.getStatus()).isEqualTo("CANCELLED");
            assertThat(order.getPaymentStatus()).isEqualTo(Order.PaymentStatus.UNPAID);
            verify(paymentRepository).save(payment);
            verify(voucherService).releaseVoucher("SALE10");
        }

        @Test
        @DisplayName("AOR-03b: khóa đơn rồi khóa sản phẩm TRƯỚC khi hoàn kho (chống AOR-04)")
        void updateOrderStatus_cancel_locksOrderThenProducts() {
            givenOrder(Order.OrderStatus.PENDING, Order.PaymentStatus.PENDING, null);

            adminOrderService.updateOrderStatus(10L, Order.OrderStatus.CANCELLED);

            InOrder inOrder = inOrder(orderRepository, productRepository);
            inOrder.verify(orderRepository).findByIdForUpdate(10L);
            inOrder.verify(productRepository).findAllByOrderIdForUpdate(10L);
            verify(orderRepository, never()).findById(any());
        }

        @Test
        @DisplayName("AOR-03c: hủy đơn đã thanh toán → REFUNDED, không đổi payment PAID")
        void updateOrderStatus_cancelPaidOrder_refunded() {
            Order order = givenOrder(Order.OrderStatus.CONFIRMED, Order.PaymentStatus.PAID, null);
            Payment payment = givenLatestPayment("PAID");

            adminOrderService.updateOrderStatus(10L, Order.OrderStatus.CANCELLED);

            assertThat(order.getPaymentStatus()).isEqualTo(Order.PaymentStatus.REFUNDED);
            assertThat(payment.getStatus()).isEqualTo("PAID");
            verify(paymentRepository, never()).save(any());
            assertThat(product.getStockQuantity()).isEqualTo(10);
        }

        @Test
        @DisplayName("Không có voucher → releaseVoucher nhận null (VoucherService tự bỏ qua)")
        void updateOrderStatus_cancelWithoutVoucher_releaseNull() {
            givenOrder(Order.OrderStatus.PENDING, Order.PaymentStatus.UNPAID, null);

            adminOrderService.updateOrderStatus(10L, Order.OrderStatus.CANCELLED);

            verify(voucherService).releaseVoucher(null);
        }
    }

    // ===============================================================
    // Không tìm thấy
    // ===============================================================
    @Nested
    @DisplayName("Không tìm thấy đơn")
    class NotFound {

        @Test
        @DisplayName("AOR-05: getOrderById id không tồn tại → 404")
        void getOrderById_notFound_404() {
            when(orderRepository.findById(999L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> adminOrderService.getOrderById(999L))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("999");
        }

        @Test
        @DisplayName("updateOrderStatus id không tồn tại → 404")
        void updateOrderStatus_notFound_404() {
            when(orderRepository.findByIdForUpdate(999L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> adminOrderService.updateOrderStatus(999L, Order.OrderStatus.CONFIRMED))
                    .isInstanceOf(ResourceNotFoundException.class);
            verify(orderRepository, never()).save(any());
        }
    }
}
