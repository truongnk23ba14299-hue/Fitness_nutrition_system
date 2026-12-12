package com.fitness.service.shop;

import com.fitness.exception.CodedResponseException;
import com.fitness.config.PaymentProperties;
import com.fitness.dto.shop.OrderItemRequest;
import com.fitness.dto.shop.OrderRequest;
import com.fitness.dto.shop.OrderResponse;
import com.fitness.dto.payment.PaymentInfoResponse;
import com.fitness.dto.shop.ValidateVoucherResponse;
import com.fitness.dto.shop.VoucherResponse;
import com.fitness.model.Order;
import com.fitness.model.Product;
import com.fitness.model.User;
import com.fitness.repository.OrderRepository;
import com.fitness.repository.PaymentRepository;
import com.fitness.repository.ProductRepository;
import com.fitness.service.payment.SePayPaymentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT) // stub save() dùng chung ở @BeforeEach
class OrderServiceTest {

    @Mock private OrderRepository orderRepository;
    @Mock private ProductRepository productRepository;
    @Mock private VoucherService voucherService;
    @Mock private SePayPaymentService sePayPaymentService;
    @Mock private PaymentRepository paymentRepository;
    @Spy  private PaymentProperties paymentProperties = new PaymentProperties(); // object thật, chỉ cần bankName

    @InjectMocks
    private OrderService orderService;

    private User userA;
    private User userB;

    @BeforeEach
    void setUp() {
        userA = User.builder().id(1L).fullName("Nguyễn Văn A").phoneVerified(false).build();
        userB = User.builder().id(2L).fullName("Trần Thị B").phoneVerified(false).build();

        // save() trả lại chính order, gán id giả như DB
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) o.setId(100L);
            return o;
        });
        when(sePayPaymentService.createVietQrPayment(any(), eq("ORDER"), anyLong(), any(), isNull()))
                .thenReturn(PaymentInfoResponse.builder().paymentCode("PAY123").build());
    }

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static Product product(long id, int stock, String price) {
        Product p = new Product();
        p.setId(id);
        p.setName("Whey " + id);
        p.setPrice(new BigDecimal(price));
        p.setStockQuantity(stock);
        p.setProductStatus(stock > 0 ? Product.ProductStatus.ACTIVE : Product.ProductStatus.OUT_OF_STOCK);
        return p;
    }

    private static OrderRequest request(String method, String voucher, OrderItemRequest... items) {
        return new OrderRequest(new ArrayList<>(List.of(items)),
                "Nguyễn Văn A", "0912345678", "1 Đại Cồ Việt, Hà Nội", null, method, voucher);
    }

    private static OrderItemRequest item(long productId, int qty) {
        return new OrderItemRequest(productId, qty);
    }

    private void givenProducts(Product... products) {
        when(productRepository.findAllByIdForUpdate(anyCollection())).thenReturn(List.of(products));
    }

    private static Order existingOrder(long id, User owner) {
        Order o = new Order();
        o.setId(id);
        o.setUser(owner);
        o.setReceiverName("x");
        o.setTotalAmount(new BigDecimal("200000"));
        o.setOrderStatus(Order.OrderStatus.PENDING);
        o.setPaymentStatus(Order.PaymentStatus.PENDING);
        return o;
    }

    private static void assertStatus(Throwable ex, HttpStatus status) {
        assertThat(ex).isInstanceOf(ResponseStatusException.class);
        assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(status);
    }

    // ===============================================================
    // createOrder — dữ liệu đầu vào không hợp lệ
    // ===============================================================
    @Nested
    @DisplayName("createOrder: đầu vào không hợp lệ")
    class InvalidInput {

        @Test
        @DisplayName("ORD-01: items rỗng → 400")
        void createOrder_emptyItems_400() {
            OrderRequest req = request("VIETQR", null);

            assertThatThrownBy(() -> orderService.createOrder(req, userA))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("Order must contain at least one item");
            verify(orderRepository, never()).save(any());
        }

        @Test
        @DisplayName("ORD-02: quantity = 0 → 400")
        void createOrder_quantityZero_400() {
            OrderRequest req = request("VIETQR", null, item(1L, 0));

            assertThatThrownBy(() -> orderService.createOrder(req, userA))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("Product Quantity must > 0");
            verify(orderRepository, never()).save(any());
        }

        @Test
        @DisplayName("ORD-03: sản phẩm không tồn tại → 400 (code trả 400, không phải 404)")
        void createOrder_productNotFound_404() {
            givenProducts(); // DB không có sản phẩm nào
            OrderRequest req = request("VIETQR", null, item(999L, 1));

            assertThatThrownBy(() -> orderService.createOrder(req, userA))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("Product not found with id:999");
            verify(orderRepository, never()).save(any());
        }

        @Test
        @DisplayName("ORD-04: stock=2, mua 3 → 409, stock không đổi")
        void createOrder_insufficientStock_409() {
            Product p = product(1L, 2, "100000");
            givenProducts(p);

            assertThatThrownBy(() -> orderService.createOrder(request("VIETQR", null, item(1L, 3)), userA))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.CONFLICT))
                    .hasMessageContaining("Not enough stock");
            assertThat(p.getStockQuantity()).isEqualTo(2);
            verify(orderRepository, never()).save(any());
            verifyNoInteractions(voucherService);
        }

        @Test
        @DisplayName("ORD-06: COD khi chưa xác thực SĐT → 403 PHONE_NOT_VERIFIED")
        void createOrder_nonVietQrMethod_400() {
            OrderRequest req = request("COD", null, item(1L, 1));

            assertThatThrownBy(() -> orderService.createOrder(req, userA))
                    .isInstanceOf(CodedResponseException.class)
                    .satisfies(ex -> assertStatus(ex, HttpStatus.FORBIDDEN))
                    .satisfies(ex -> assertThat(((CodedResponseException) ex).getCode())
                            .isEqualTo("PHONE_NOT_VERIFIED"))
                    .hasMessageContaining("Vui lòng chọn chuyển khoản VietQR");
            verifyNoInteractions(productRepository);
        }

        @Test
        @DisplayName("ORD-06b: không truyền paymentMethod → mặc định COD → cũng bị chặn")
        void createOrder_nullMethodDefaultsToCod_403() {
            OrderRequest req = request(null, null, item(1L, 1));

            assertThatThrownBy(() -> orderService.createOrder(req, userA))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.FORBIDDEN));
        }
    }

    // ===============================================================
    // createOrder — luồng thành công
    // ===============================================================
    @Nested
    @DisplayName("createOrder: thành công")
    class ValidOrder {

        @Test
        @DisplayName("ORD-05: stock=10, mua 2 qua VietQR → stock=8, PENDING, có QR")
        void createOrder_valid_decreasesStockAndCreatesQr() {
            Product p = product(1L, 10, "150000");
            givenProducts(p);

            OrderResponse res = orderService.createOrder(request("VIETQR", null, item(1L, 2)), userA);

            assertThat(p.getStockQuantity()).isEqualTo(8);
            assertThat(res.status()).isEqualTo("PENDING");
            assertThat(res.paymentStatus()).isEqualTo("PENDING");
            assertThat(res.totalAmount()).isEqualByComparingTo("300000");
            assertThat(res.payment()).isNotNull();
            assertThat(res.payment().paymentCode()).isEqualTo("PAY123");
            verify(sePayPaymentService).createVietQrPayment(
                    eq(userA), eq("ORDER"), eq(100L), eq(new BigDecimal("300000")), isNull());
        }

        @Test
        @DisplayName("ORD-06c: COD khi đã xác thực SĐT → PENDING/UNPAID, không tạo QR")
        void createOrder_codVerifiedPhone_unpaidNoQr() {
            userA.setPhoneVerified(true);
            givenProducts(product(1L, 10, "150000"));

            OrderResponse res = orderService.createOrder(request("COD", null, item(1L, 1)), userA);

            assertThat(res.paymentMethod()).isEqualTo("COD");
            assertThat(res.paymentStatus()).isEqualTo("UNPAID");
            assertThat(res.payment()).isNull();
            verify(sePayPaymentService, never()).createVietQrPayment(any(), anyString(), anyLong(), any(), any());
        }

        @Test
        @DisplayName("ORD-07: voucher 10%, tổng 1tr → total = 900k, voucher bị trừ lượt")
        void createOrder_withVoucher_totalDiscounted() {
            givenProducts(product(1L, 10, "500000"));
            VoucherResponse voucher = new VoucherResponse(5L, "SALE10", "Giảm 10%",
                    null, null, null, null, null, null, null, null, null, null);
            when(voucherService.applyAndConsumeVoucher(eq("SALE10"), any(BigDecimal.class), eq("PRODUCT")))
                    .thenReturn(ValidateVoucherResponse.success("OK",
                            new BigDecimal("100000"), new BigDecimal("900000"), voucher));

            OrderResponse res = orderService.createOrder(request("VIETQR", "SALE10", item(1L, 2)), userA);

            // Server tự tính subtotal rồi mới gửi sang VoucherService (không tin số từ client)
            ArgumentCaptor<BigDecimal> subtotal = ArgumentCaptor.forClass(BigDecimal.class);
            verify(voucherService).applyAndConsumeVoucher(eq("SALE10"), subtotal.capture(), eq("PRODUCT"));
            assertThat(subtotal.getValue()).isEqualByComparingTo("1000000");

            assertThat(res.subtotal()).isEqualByComparingTo("1000000");
            assertThat(res.discountAmount()).isEqualByComparingTo("100000");
            assertThat(res.totalAmount()).isEqualByComparingTo("900000");
            assertThat(res.voucherCode()).isEqualTo("SALE10");
        }

        @Test
        @DisplayName("ORD-08: cùng Idempotency-Key → trả đơn cũ, không trừ kho / voucher lần 2")
        void createOrder_sameIdempotencyKey_returnsExisting() {
            Order existing = existingOrder(55L, userA);
            when(orderRepository.findByUserIdAndIdempotencyKey(1L, "key-abc-123"))
                    .thenReturn(Optional.of(existing));

            OrderResponse res = orderService.createOrder(
                    request("VIETQR", "SALE10", item(1L, 2)), userA, "key-abc-123");

            assertThat(res.orderId()).isEqualTo(55L);
            verifyNoInteractions(productRepository, voucherService);
            verify(orderRepository, never()).save(any());
            verify(sePayPaymentService, never()).createVietQrPayment(any(), anyString(), anyLong(), any(), any());
        }

        @Test
        @DisplayName("ORD-09: items [P1×1, P1×2] → gộp thành 1 dòng P1×3")
        @SuppressWarnings("unchecked")
        void createOrder_duplicateProductLines_merged() {
            Product p = product(1L, 10, "100000");
            givenProducts(p);

            OrderResponse res = orderService.createOrder(
                    request("VIETQR", null, item(1L, 1), item(1L, 2)), userA);

            assertThat(res.items()).hasSize(1);
            assertThat(res.items().get(0).quantity()).isEqualTo(3);
            assertThat(p.getStockQuantity()).isEqualTo(7);

            ArgumentCaptor<Collection<Long>> ids = ArgumentCaptor.forClass(Collection.class);
            verify(productRepository).findAllByIdForUpdate(ids.capture());
            assertThat(ids.getValue()).containsExactly(1L);
        }
    }

    // ===============================================================
    // Xem đơn hàng
    // ===============================================================
    @Nested
    @DisplayName("Xem đơn hàng")
    class ViewOrders {

        @Test
        @DisplayName("ORD-11: User B xem đơn của A → 404, query luôn kèm userId của người gọi")
        void getMyOrderById_otherUser_404or403() {
            when(orderRepository.findByIdAndUserId(10L, 2L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> orderService.getMyOrderById(10L, userB))
                    .satisfies(ex -> assertStatus(ex, HttpStatus.NOT_FOUND));
            verify(orderRepository).findByIdAndUserId(10L, 2L);
            verify(orderRepository, never()).findById(anyLong()); // không được tra theo id trần
        }

        @Test
        @DisplayName("ORD-12: A có 2 đơn → thấy đúng 2, chỉ query theo userId của A")
        void getMyOrders_returnsOnlyOwn() {
            when(orderRepository.findByUserIdOrderByCreatedAtDesc(1L))
                    .thenReturn(List.of(existingOrder(11L, userA), existingOrder(12L, userA)));
            when(paymentRepository.findByRefTypeAndRefIdIn(eq("ORDER"), any())).thenReturn(List.of());

            List<OrderResponse> res = orderService.getMyOrders(userA);

            assertThat(res).extracting(OrderResponse::orderId).containsExactly(11L, 12L);
            verify(orderRepository).findByUserIdOrderByCreatedAtDesc(1L);
            verify(orderRepository, never()).findByUserIdOrderByCreatedAtDesc(2L);
            verify(orderRepository, never()).findAll();
        }
    }
}
