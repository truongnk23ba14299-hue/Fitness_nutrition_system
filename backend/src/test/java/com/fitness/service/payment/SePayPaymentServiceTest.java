package com.fitness.service.payment;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fitness.config.PaymentProperties;
import com.fitness.dto.payment.PaymentInfoResponse;
import com.fitness.dto.payment.SePayWebhookRequest;
import com.fitness.model.*;
import com.fitness.repository.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SePayPaymentServiceTest {

    @Mock private PaymentRepository paymentRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private PackageEnrollmentRepository enrollmentRepository;
    @Mock private VoucherRepository voucherRepository;
    @Mock private BankTransactionRepository bankTransactionRepository;
    @Mock private NotificationRepository notificationRepository;
    @Mock private UserRepository userRepository;
    @Mock private EntityManager entityManager;

    private PaymentProperties paymentProperties;
    private SePayPaymentService sePayPaymentService;

    @BeforeEach
    void setUp() {
        paymentProperties = new PaymentProperties();
        paymentProperties.setQrExpireMinutes(10);
        paymentProperties.setDevSimulateEnabled(false);

        PaymentProperties.Sepay sepay = new PaymentProperties.Sepay();
        sepay.setBankCode("MB");
        sepay.setBankName("MB Bank");
        sepay.setAccountNumber("0123456789");
        sepay.setAccountName("FITLIFE GYM");
        sepay.setWebhookApiKey("secret-test-key");
        paymentProperties.setSepay(sepay);

        sePayPaymentService = new SePayPaymentService(
                paymentRepository,
                orderRepository,
                enrollmentRepository,
                voucherRepository,
                bankTransactionRepository,
                notificationRepository,
                userRepository,
                paymentProperties,
                new ObjectMapper(),
                entityManager
        );
    }

    // ---------------------------------------------------------------
    // Shared test fixture helpers
    // ---------------------------------------------------------------
    private static User clientUser() {
        return User.builder()
                .id(10L)
                .fullName("Nguyen Van A")
                .phone("0912345678")
                .role("ROLE_CLIENT")
                .build();
    }

    private static User staffUser() {
        return User.builder()
                .id(2L)
                .fullName("Le Tan B")
                .role("ROLE_STAFF")
                .build();
    }

    private void stubSaveReturnsPassedPayment() {
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> {
            Payment p = inv.getArgument(0);
            if (p.getId() == null) {
                p.setId(1L);
            }
            return p;
        });
    }

    private static SePayWebhookRequest webhookPayload(Long id, String transferType, String amount, String content) {
        SePayWebhookRequest req = new SePayWebhookRequest();
        req.setId(id);
        req.setTransferType(transferType);
        req.setTransferAmount(new BigDecimal(amount));
        req.setContent(content);
        req.setReferenceCode("FT12345");
        req.setTransactionDate("2026-12-04 10:00:00");
        return req;
    }

    private static Payment pendingPayment(String refType, Long refId, String code, String amount, User owner) {
        return Payment.builder()
                .id(100L)
                .paymentCode(code)
                .refType(refType)
                .refId(refId)
                .amount(new BigDecimal(amount))
                .status("PENDING")
                .user(owner)
                .expiresAt(LocalDateTime.now().plusMinutes(10))
                .build();
    }

    private static Order pendingOrderWithItemAndVoucher(Long orderId, String voucherCode, Product product, int qty) {
        Order order = new Order();
        order.setId(orderId);
        order.setOrderStatus(Order.OrderStatus.PENDING);
        order.setPaymentStatus(Order.PaymentStatus.PENDING);
        order.setVoucherCode(voucherCode);

        OrderItem item = new OrderItem();
        item.setProduct(product);
        item.setProductName(product.getName());
        item.setQuantity(qty);
        item.setUnitPrice(product.getPrice());
        item.setSubTotal(product.getPrice().multiply(BigDecimal.valueOf(qty)));
        order.addItem(item);
        return order;
    }

    private BankTransaction captureSavedBankTransaction() {
        ArgumentCaptor<BankTransaction> captor = ArgumentCaptor.forClass(BankTransaction.class);
        verify(bankTransactionRepository).saveAndFlush(captor.capture());
        return captor.getValue();
    }

    // ===============================================================
    // 1. Payment creation (PAY-01 -> PAY-03)
    // ===============================================================
    @Nested
    @DisplayName("Create VietQR & cash payments")
    class CreatePaymentTests {

        @Test
        @DisplayName("PAY-01: create VietQR for ENROLLMENT -> PENDING, with paymentCode and qr-expire-minutes")
        void createVietQrPayment_enrollment_createsPending() {
            // GIVEN
            stubSaveReturnsPassedPayment();
            User user = clientUser();
            LocalDateTime before = LocalDateTime.now();

            // WHEN
            PaymentInfoResponse res = sePayPaymentService.createVietQrPayment(
                    user, "ENROLLMENT", 42L, new BigDecimal("500000"), null
            );
            LocalDateTime after = LocalDateTime.now();

            // THEN
            assertThat(res.status()).isEqualTo("PENDING");
            assertThat(res.paymentCode()).isEqualTo("FLPKG42");
            assertThat(res.invoiceNo()).isEqualTo("INV-PKG-42");
            assertThat(res.refType()).isEqualTo("ENROLLMENT");
            assertThat(res.refId()).isEqualTo(42L);
            assertThat(res.amount()).isEqualByComparingTo("500000");
            assertThat(res.method()).isEqualTo("VIETQR");
            assertThat(res.bankName()).isEqualTo("MB Bank");
            assertThat(res.qrUrl())
                    .contains("acc=0123456789")
                    .contains("bank=MB")
                    .contains("amount=500000")
                    .contains("des=FLPKG42");
            assertThat(res.expiresAt())
                    .isAfterOrEqualTo(before.plusMinutes(10))
                    .isBeforeOrEqualTo(after.plusMinutes(10));

            verify(paymentRepository).save(any(Payment.class));
        }

        @Test
        @DisplayName("PAY-02: invalid refType -> throws IllegalArgumentException, does not save")
        void createVietQrPayment_invalidRefType_throws() {
            // WHEN & THEN
            assertThatThrownBy(() -> sePayPaymentService.createVietQrPayment(
                    clientUser(), "ABC", 1L, new BigDecimal("500000"), null
            ))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("Invalid reference type");

            verify(paymentRepository, never()).save(any());
        }

        @Test
        @DisplayName("PAY-03: create immediate POS cash payment -> PAID immediately")
        void createImmediatePaidPayment_cash_createsPaid() {
            // GIVEN
            stubSaveReturnsPassedPayment();
            User client = clientUser();
            User staff = staffUser();

            // WHEN
            Payment result = sePayPaymentService.createImmediatePaidPayment(
                    client, "POS", 18L, new BigDecimal("300000"), "CASH", staff
            );

            // THEN
            assertThat(result.getStatus()).isEqualTo("PAID");
            assertThat(result.getPaymentCode()).isEqualTo("FLPOS18");
            assertThat(result.getInvoiceNo()).isEqualTo("INV-POS-18");
            assertThat(result.getRefType()).isEqualTo("POS");
            assertThat(result.getRefId()).isEqualTo(18L);
            assertThat(result.getAmount()).isEqualByComparingTo("300000");
            assertThat(result.getMethod()).isEqualTo("CASH");
            assertThat(result.getGateway()).isEqualTo("CASH");
            assertThat(result.getPaidAt()).isNotNull();
            assertThat(result.getStaff()).isEqualTo(staff);

            verify(paymentRepository).save(any(Payment.class));
        }
    }

    // ===============================================================
    // 2. Webhook auth & input validation (PAY-04 -> PAY-09)
    // ===============================================================
    @Nested
    @DisplayName("Webhook auth & validation")
    class WebhookAuthAndValidationTests {

        @Test
        @DisplayName("PAY-04: missing webhook API key config -> 500")
        void webhook_missingApiKeyConfig_returns500() {
            paymentProperties.getSepay().setWebhookApiKey("  ");

            assertThatThrownBy(() -> sePayPaymentService.handleSePayWebhook(
                    "Apikey any", webhookPayload(1L, "in", "500000", "FLPKG42")
            ))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR))
                    .hasMessageContaining("SePay Webhook API Key is not configured");
        }

        @Test
        @DisplayName("PAY-05: missing Authorization header -> 401")
        void webhook_missingAuthHeader_returns401() {
            assertThatThrownBy(() -> sePayPaymentService.handleSePayWebhook(
                    null, webhookPayload(1L, "in", "500000", "FLPKG42")
            ))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.UNAUTHORIZED))
                    .hasMessageContaining("Missing Authorization Apikey header");
        }

        @Test
        @DisplayName("PAY-06: wrong webhook API key -> 401")
        void webhook_wrongApiKey_returns401() {
            assertThatThrownBy(() -> sePayPaymentService.handleSePayWebhook(
                    "Apikey wrong-key", webhookPayload(1L, "in", "500000", "FLPKG42")
            ))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.UNAUTHORIZED))
                    .hasMessageContaining("Invalid SePay Webhook API Key");
        }

        @Test
        @DisplayName("PAY-07: uppercase APIKEY prefix is accepted")
        void webhook_apiKeyCaseInsensitivePrefix_accepted() {
            assertThatCode(() -> sePayPaymentService.handleSePayWebhook(
                    "APIKEY secret-test-key", webhookPayload(1L, "out", "500000", "FLPKG42")
            )).doesNotThrowAnyException();
        }

        @Test
        @DisplayName("PAY-08: null payload -> 400")
        void webhook_nullPayload_returns400() {
            assertThatThrownBy(() -> sePayPaymentService.handleSePayWebhook("Apikey secret-test-key", null))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("Webhook payload is empty");
        }

        @Test
        @DisplayName("PAY-09: outgoing transfer (transferType=out) -> ignored, nothing saved")
        void webhook_transferTypeOut_ignored() {
            sePayPaymentService.handleSePayWebhook(
                    "Apikey secret-test-key", webhookPayload(1L, "out", "500000", "FLPKG42")
            );

            verifyNoInteractions(bankTransactionRepository, paymentRepository);
        }
    }

    // ===============================================================
    // 3. Incoming webhook transfer processing (PAY-10 -> PAY-17)
    // ===============================================================
    @Nested
    @DisplayName("Webhook incoming transfer processing")
    class WebhookProcessingTests {

        @Test
        @DisplayName("PAY-10: exact amount for ENROLLMENT -> Payment PAID, enrollment ACTIVE")
        void webhook_exactAmount_marksPaidAndActivatesEnrollment() {
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "500000", clientUser());
            PackageEnrollment enrollment = PackageEnrollment.builder()
                    .id(42L)
                    .status(EnrollmentStatus.PENDING_PAYMENT)
                    .build();

            when(bankTransactionRepository.findByGatewayTransactionId("1001")).thenReturn(Optional.empty());
            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG42")).thenReturn(Optional.of(payment));
            when(enrollmentRepository.findById(42L)).thenReturn(Optional.of(enrollment));

            sePayPaymentService.handleSePayWebhook(
                    "Apikey secret-test-key", webhookPayload(1001L, "in", "500000", "CK FLPKG42")
            );

            assertThat(payment.getStatus()).isEqualTo("PAID");
            assertThat(payment.getPaidAt()).isNotNull();
            assertThat(enrollment.getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);

            BankTransaction tx = captureSavedBankTransaction();
            assertThat(tx.getStatus()).isEqualTo(BankTransaction.MATCHED);
            assertThat(tx.getRefundAmount()).isNull();
        }

        @Test
        @DisplayName("PAY-11: exact amount for ORDER -> Payment PAID, Order PAID & CONFIRMED")
        void webhook_exactAmount_order_marksOrderPaid() {
            Payment payment = pendingPayment("ORDER", 105L, "FLORD105", "250000", clientUser());
            Order order = new Order();
            order.setId(105L);
            order.setOrderStatus(Order.OrderStatus.PENDING);
            order.setPaymentStatus(Order.PaymentStatus.PENDING);

            when(bankTransactionRepository.findByGatewayTransactionId("1002")).thenReturn(Optional.empty());
            when(paymentRepository.findByPaymentCodeForUpdate("FLORD105")).thenReturn(Optional.of(payment));
            when(orderRepository.findById(105L)).thenReturn(Optional.of(order));

            sePayPaymentService.handleSePayWebhook(
                    "Apikey secret-test-key", webhookPayload(1002L, "in", "250000", "FLORD105")
            );

            assertThat(payment.getStatus()).isEqualTo("PAID");
            assertThat(order.getPaymentStatus()).isEqualTo(Order.PaymentStatus.PAID);
            assertThat(order.getOrderStatus()).isEqualTo(Order.OrderStatus.CONFIRMED);
        }

        @Test
        @DisplayName("PAY-12: underpaid transfer -> keeps PENDING, records BankTransaction UNDERPAID")
        void webhook_underpaid_notActivated() {
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "500000", clientUser());

            when(bankTransactionRepository.findByGatewayTransactionId("1003")).thenReturn(Optional.empty());
            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG42")).thenReturn(Optional.of(payment));

            sePayPaymentService.handleSePayWebhook(
                    "Apikey secret-test-key", webhookPayload(1003L, "in", "300000", "FLPKG42")
            );

            assertThat(payment.getStatus()).isEqualTo("PENDING");
            verifyNoInteractions(enrollmentRepository);

            BankTransaction tx = captureSavedBankTransaction();
            assertThat(tx.getStatus()).isEqualTo(BankTransaction.UNDERPAID);
            assertThat(tx.getDetectedStatus()).isEqualTo(BankTransaction.UNDERPAID);
            assertThat(tx.getRefundAmount()).isEqualByComparingTo("300000");
        }

        @Test
        @DisplayName("PAY-13: overpaid transfer -> activates PAID and records OVERPAID excess for reconciliation")
        void webhook_overpaid_recordedForReconciliation() {
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "500000", clientUser());
            PackageEnrollment enrollment = PackageEnrollment.builder()
                    .id(42L)
                    .status(EnrollmentStatus.PENDING_PAYMENT)
                    .build();

            when(bankTransactionRepository.findByGatewayTransactionId("1004")).thenReturn(Optional.empty());
            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG42")).thenReturn(Optional.of(payment));
            when(enrollmentRepository.findById(42L)).thenReturn(Optional.of(enrollment));

            sePayPaymentService.handleSePayWebhook(
                    "Apikey secret-test-key", webhookPayload(1004L, "in", "650000", "FLPKG42")
            );

            assertThat(payment.getStatus()).isEqualTo("PAID");
            assertThat(enrollment.getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);

            BankTransaction tx = captureSavedBankTransaction();
            assertThat(tx.getStatus()).isEqualTo(BankTransaction.OVERPAID);
            assertThat(tx.getDetectedStatus()).isEqualTo(BankTransaction.OVERPAID);
            assertThat(tx.getRefundAmount()).isEqualByComparingTo("150000");
        }

        @Test
        @DisplayName("PAY-14: content without FitLife code -> records UNMATCHED, does not throw")
        void webhook_noMatchingCode_recordedUnmatched() {
            when(bankTransactionRepository.findByGatewayTransactionId("1005")).thenReturn(Optional.empty());

            sePayPaymentService.handleSePayWebhook(
                    "Apikey secret-test-key", webhookPayload(1005L, "in", "200000", "chuyen tien mua hang")
            );

            verifyNoInteractions(paymentRepository);

            BankTransaction tx = captureSavedBankTransaction();
            assertThat(tx.getStatus()).isEqualTo(BankTransaction.UNMATCHED);
            assertThat(tx.getPaymentCode()).isNull();
            assertThat(tx.getRefundAmount()).isEqualByComparingTo("200000");
        }

        @Test
        @DisplayName("PAY-15: lowercase payment code in content -> normalized to uppercase and matched")
        void webhook_codeInContentLowercase_matched() {
            Payment payment = pendingPayment("ENROLLMENT", 123L, "FLPKG123", "500000", clientUser());

            when(bankTransactionRepository.findByGatewayTransactionId("1006")).thenReturn(Optional.empty());
            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG123")).thenReturn(Optional.of(payment));

            sePayPaymentService.handleSePayWebhook(
                    "Apikey secret-test-key", webhookPayload(1006L, "in", "500000", "thanh toan flpkg123")
            );

            verify(paymentRepository).findByPaymentCodeForUpdate("FLPKG123");
            assertThat(payment.getStatus()).isEqualTo("PAID");
        }

        @Test
        @DisplayName("PAY-16: duplicate gatewayTransactionId -> ignored on second delivery")
        void webhook_duplicateTransactionId_ignored() {
            when(bankTransactionRepository.findByGatewayTransactionId("9999"))
                    .thenReturn(Optional.of(BankTransaction.builder().id(1L).gatewayTransactionId("9999").build()));

            sePayPaymentService.handleSePayWebhook(
                    "Apikey secret-test-key", webhookPayload(9999L, "in", "500000", "FLPKG42")
            );

            verify(bankTransactionRepository, never()).saveAndFlush(any());
            verifyNoInteractions(paymentRepository);
        }

        @Test
        @DisplayName("PAY-17: transfer received after Payment EXPIRED -> records BankTransaction LATE, does not activate")
        void webhook_paymentAlreadyExpired_markedLate() {
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "500000", clientUser());
            payment.setStatus("EXPIRED");

            when(bankTransactionRepository.findByGatewayTransactionId("1007")).thenReturn(Optional.empty());
            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG42")).thenReturn(Optional.of(payment));

            sePayPaymentService.handleSePayWebhook(
                    "Apikey secret-test-key", webhookPayload(1007L, "in", "500000", "FLPKG42")
            );

            assertThat(payment.getStatus()).isEqualTo("EXPIRED");
            verifyNoInteractions(enrollmentRepository);

            BankTransaction tx = captureSavedBankTransaction();
            assertThat(tx.getStatus()).isEqualTo(BankTransaction.LATE);
            assertThat(tx.getDetectedStatus()).isEqualTo(BankTransaction.LATE);
            assertThat(tx.getRefundAmount()).isEqualByComparingTo("500000");
        }

        @Test
        @DisplayName("Customer closes popup & clicks Cancel before transferring -> records BankTransaction LATE, alerts Admin/Staff, does not auto-activate")
        void webhook_paymentAlreadyCancelled_markedLate() {
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "500000", clientUser());
            payment.setStatus("CANCELLED");
            User admin = User.builder().id(1L).fullName("Admin").role("ROLE_ADMIN").build();

            when(bankTransactionRepository.findByGatewayTransactionId("1008")).thenReturn(Optional.empty());
            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG42")).thenReturn(Optional.of(payment));
            when(userRepository.findByRoleIn(anyList())).thenReturn(List.of(admin));

            sePayPaymentService.handleSePayWebhook(
                    "Apikey secret-test-key", webhookPayload(1008L, "in", "500000", "FLPKG42")
            );

            assertThat(payment.getStatus()).isEqualTo("CANCELLED");
            verifyNoInteractions(enrollmentRepository);

            BankTransaction tx = captureSavedBankTransaction();
            assertThat(tx.getStatus()).isEqualTo(BankTransaction.LATE);
            assertThat(tx.getDetectedStatus()).isEqualTo(BankTransaction.LATE);
            assertThat(tx.getRefundAmount()).isEqualByComparingTo("500000");
            verify(notificationRepository).save(any(Notification.class));
        }
    }

    // ===============================================================
    // 4. Cancel transaction & status lookup (PAY-18 -> PAY-21)
    // ===============================================================
    @Nested
    @DisplayName("Cancel & status lookup")
    class CancelAndStatusTests {

        @Test
        @DisplayName("PAY-18: cancel PENDING payment for ORDER -> CANCELLED, cancels order, restores stock & voucher")
        void cancelPayment_pending_cancelsAndRestoresVoucher() {
            User owner = clientUser();
            Product product = new Product();
            product.setId(5L);
            product.setName("Whey");
            product.setPrice(new BigDecimal("250000"));
            product.setStockQuantity(5);
            product.setProductStatus(Product.ProductStatus.ACTIVE);

            Order order = pendingOrderWithItemAndVoucher(105L, "SALE10", product, 2);
            Payment payment = pendingPayment("ORDER", 105L, "FLORD105", "450000", owner);

            when(paymentRepository.findByPaymentCodeForUpdate("FLORD105")).thenReturn(Optional.of(payment));
            when(orderRepository.findById(105L)).thenReturn(Optional.of(order));

            PaymentInfoResponse res = sePayPaymentService.cancelPayment("FLORD105", owner);

            assertThat(res.status()).isEqualTo("CANCELLED");
            assertThat(order.getOrderStatus()).isEqualTo(Order.OrderStatus.CANCELLED);
            assertThat(order.getPaymentStatus()).isEqualTo(Order.PaymentStatus.UNPAID);
            assertThat(product.getStockQuantity()).isEqualTo(7);
            verify(voucherRepository).decrementUsedCount("SALE10");
        }

        @Test
        @DisplayName("PAY-19: cancel non-PENDING payment -> 400")
        void cancelPayment_notPending_throws() {
            User owner = clientUser();
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "500000", owner);
            payment.setStatus("PAID");

            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG42")).thenReturn(Optional.of(payment));

            assertThatThrownBy(() -> sePayPaymentService.cancelPayment("FLPKG42", owner))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("Only pending payments can be cancelled");
        }

        @Test
        @DisplayName("PAY-20: another user cancels owner's transaction -> 403")
        void cancelPayment_otherUser_forbidden() {
            User owner = clientUser();
            User other = User.builder().id(99L).role("ROLE_CLIENT").build();
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "500000", owner);

            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG42")).thenReturn(Optional.of(payment));

            assertThatThrownBy(() -> sePayPaymentService.cancelPayment("FLPKG42", other))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.FORBIDDEN))
                    .hasMessageContaining("You do not have permission to access this transaction!");
        }

        @Test
        @DisplayName("PAY-21: lookup non-existent payment code -> 404")
        void getPaymentStatus_notFound_404() {
            when(paymentRepository.findByPaymentCode("KHONGCO")).thenReturn(Optional.empty());

            assertThatThrownBy(() -> sePayPaymentService.getPaymentStatus("KHONGCO", clientUser()))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.NOT_FOUND))
                    .hasMessageContaining("Payment transaction not found");
        }
    }

    // ===============================================================
    // 5. QR expiration & dev simulation (PAY-22 -> PAY-25)
    // ===============================================================
    @Nested
    @DisplayName("Expire & dev simulation")
    class ExpireAndDevSimulateTests {

        @Test
        @DisplayName("PAY-22: expire PENDING payment -> EXPIRED, cancels order, restores stock & voucher")
        void expireSinglePayment_pending_expiresAndCancelsSource() {
            Product product = new Product();
            product.setId(5L);
            product.setName("Whey");
            product.setPrice(new BigDecimal("100000"));
            product.setStockQuantity(3);
            product.setProductStatus(Product.ProductStatus.ACTIVE);

            Order order = pendingOrderWithItemAndVoucher(105L, "SALE10", product, 2);
            Payment payment = pendingPayment("ORDER", 105L, "FLORD105", "180000", clientUser());
            payment.setExpiresAt(LocalDateTime.now().minusMinutes(5));

            when(entityManager.find(Payment.class, payment.getId(), LockModeType.PESSIMISTIC_WRITE))
                    .thenReturn(payment);
            when(orderRepository.findById(105L)).thenReturn(Optional.of(order));

            sePayPaymentService.expireSinglePayment(payment);

            assertThat(payment.getStatus()).isEqualTo("EXPIRED");
            assertThat(order.getOrderStatus()).isEqualTo(Order.OrderStatus.CANCELLED);
            assertThat(product.getStockQuantity()).isEqualTo(5);
            verify(voucherRepository).decrementUsedCount("SALE10");
        }

        @Test
        @DisplayName("PAY-23: expire already PAID payment -> unchanged")
        void expireSinglePayment_alreadyPaid_noChange() {
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "500000", clientUser());
            payment.setStatus("PAID");

            when(entityManager.find(Payment.class, payment.getId(), LockModeType.PESSIMISTIC_WRITE))
                    .thenReturn(payment);

            sePayPaymentService.expireSinglePayment(payment);

            assertThat(payment.getStatus()).isEqualTo("PAID");
            verify(paymentRepository, never()).save(any());
            verifyNoInteractions(orderRepository, enrollmentRepository, voucherRepository);
        }

        @Test
        @DisplayName("PAY-24: dev-simulate-enabled=false -> 403")
        void simulatePaidForDev_disabled_403() {
            paymentProperties.setDevSimulateEnabled(false);

            assertThatThrownBy(() -> sePayPaymentService.simulatePaidForDev("FLPKG42"))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.FORBIDDEN))
                    .hasMessageContaining("Payment simulation mode is disabled!");
        }

        @Test
        @DisplayName("PAY-25: dev-simulate-enabled=true & PENDING -> marks PAID and activates package")
        void simulatePaidForDev_enabled_marksPaid() {
            paymentProperties.setDevSimulateEnabled(true);
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "500000", clientUser());
            PackageEnrollment enrollment = PackageEnrollment.builder()
                    .id(42L)
                    .status(EnrollmentStatus.PENDING_PAYMENT)
                    .build();

            when(paymentRepository.findByPaymentCode("FLPKG42")).thenReturn(Optional.of(payment));
            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG42")).thenReturn(Optional.of(payment));
            when(enrollmentRepository.findById(42L)).thenReturn(Optional.of(enrollment));

            PaymentInfoResponse res = sePayPaymentService.simulatePaidForDev("FLPKG42");

            assertThat(res.status()).isEqualTo("PAID");
            assertThat(payment.getStatus()).isEqualTo("PAID");
            assertThat(enrollment.getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);
        }
    }

    // ===============================================================
    // 6. Reactivate LATE transfers (PAY-26 -> PAY-27)
    // ===============================================================
    @Nested
    @DisplayName("Reactivate late payment")
    class ReactivateLatePaymentTests {

        @Test
        @DisplayName("PAY-26: reactivate ORDER -> 400 (order already restored stock)")
        void reactivateLatePayment_order_rejected() {
            Payment payment = pendingPayment("ORDER", 105L, "FLORD105", "500000", clientUser());
            payment.setStatus("EXPIRED");
            BankTransaction tx = BankTransaction.builder()
                    .id(1L)
                    .payment(payment)
                    .status(BankTransaction.LATE)
                    .amount(new BigDecimal("500000"))
                    .build();

            when(paymentRepository.findByPaymentCodeForUpdate("FLORD105")).thenReturn(Optional.of(payment));

            assertThatThrownBy(() -> sePayPaymentService.reactivateLatePayment(tx))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("Only membership packages can be reactivated");
        }

        @Test
        @DisplayName("PAY-27: reactivate late ENROLLMENT -> Payment PAID, Enrollment ACTIVE")
        void reactivateLatePayment_enrollment_activates() {
            User owner = clientUser();
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "500000", owner);
            payment.setStatus("EXPIRED");
            PackageEnrollment enrollment = PackageEnrollment.builder()
                    .id(42L)
                    .status(EnrollmentStatus.CANCELLED)
                    .build();
            BankTransaction tx = BankTransaction.builder()
                    .id(1L)
                    .payment(payment)
                    .status(BankTransaction.LATE)
                    .amount(new BigDecimal("500000"))
                    .gatewayTransactionId("TX-LATE-1")
                    .gatewayReferenceCode("FT-LATE")
                    .rawPayload("{}")
                    .build();

            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG42")).thenReturn(Optional.of(payment));
            when(enrollmentRepository.findById(42L)).thenReturn(Optional.of(enrollment));

            sePayPaymentService.reactivateLatePayment(tx);

            assertThat(payment.getStatus()).isEqualTo("PAID");
            assertThat(payment.getPaidAt()).isNotNull();
            assertThat(payment.getGatewayTransactionId()).isEqualTo("TX-LATE-1");
            assertThat(enrollment.getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);
            verify(notificationRepository).save(any(Notification.class));
        }

        @Test
        @DisplayName("Reactivate CANCELLED ENROLLMENT with voucher -> re-consumes 1 voucher slot")
        void reactivateLatePayment_cancelledEnrollmentWithVoucher_reconsumesVoucher() {
            User owner = clientUser();
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "450000", owner);
            payment.setStatus("CANCELLED");
            PackageEnrollment enrollment = PackageEnrollment.builder()
                    .id(42L)
                    .status(EnrollmentStatus.CANCELLED)
                    .voucherCode("SALE10")
                    .build();
            Voucher voucher = Voucher.builder().id(7L).code("SALE10").build();
            BankTransaction tx = BankTransaction.builder()
                    .id(2L)
                    .payment(payment)
                    .status(BankTransaction.LATE)
                    .amount(new BigDecimal("450000"))
                    .gatewayTransactionId("TX-LATE-2")
                    .build();

            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG42")).thenReturn(Optional.of(payment));
            when(enrollmentRepository.findById(42L)).thenReturn(Optional.of(enrollment));
            when(voucherRepository.findByCodeIgnoreCase("SALE10")).thenReturn(Optional.of(voucher));
            when(voucherRepository.incrementUsedCountIfAvailable(7L)).thenReturn(1);

            sePayPaymentService.reactivateLatePayment(tx);

            assertThat(payment.getStatus()).isEqualTo("PAID");
            assertThat(enrollment.getStatus()).isEqualTo(EnrollmentStatus.ACTIVE);
            verify(voucherRepository).incrementUsedCountIfAvailable(7L);
        }

        @Test
        @DisplayName("Reactivate ENROLLMENT when voucher ran out after cancellation -> 409 Conflict")
        void reactivateLatePayment_voucherOutOfSlots_throws409() {
            User owner = clientUser();
            Payment payment = pendingPayment("ENROLLMENT", 42L, "FLPKG42", "450000", owner);
            payment.setStatus("CANCELLED");
            PackageEnrollment enrollment = PackageEnrollment.builder()
                    .id(42L)
                    .status(EnrollmentStatus.CANCELLED)
                    .voucherCode("SALE10")
                    .build();
            Voucher voucher = Voucher.builder().id(7L).code("SALE10").build();
            BankTransaction tx = BankTransaction.builder()
                    .id(3L)
                    .payment(payment)
                    .status(BankTransaction.LATE)
                    .amount(new BigDecimal("450000"))
                    .gatewayTransactionId("TX-LATE-3")
                    .build();

            when(paymentRepository.findByPaymentCodeForUpdate("FLPKG42")).thenReturn(Optional.of(payment));
            when(enrollmentRepository.findById(42L)).thenReturn(Optional.of(enrollment));
            when(voucherRepository.findByCodeIgnoreCase("SALE10")).thenReturn(Optional.of(voucher));
            when(voucherRepository.incrementUsedCountIfAvailable(7L)).thenReturn(0);

            assertThatThrownBy(() -> sePayPaymentService.reactivateLatePayment(tx))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.CONFLICT))
                    .hasMessageContaining("has reached its usage limit");
        }
    }
}