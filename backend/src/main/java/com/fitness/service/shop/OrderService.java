package com.fitness.service.shop;

import com.fitness.config.PaymentProperties;
import com.fitness.dto.shop.OrderItemRequest;
import com.fitness.dto.shop.OrderRequest;
import com.fitness.dto.shop.OrderResponse;
import com.fitness.dto.payment.PaymentInfoResponse;
import com.fitness.dto.shop.ValidateVoucherResponse;
import com.fitness.model.Order;
import com.fitness.model.OrderItem;
import com.fitness.model.Payment;
import com.fitness.model.Product;
import com.fitness.model.User;
import com.fitness.repository.OrderRepository;
import com.fitness.repository.PaymentRepository;
import com.fitness.repository.ProductRepository;
import com.fitness.service.payment.SePayPaymentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OrderService {
    private static final int MAX_QTY_PER_PRODUCT = 50;

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final VoucherService voucherService;
    private final SePayPaymentService sePayPaymentService;
    private final PaymentRepository paymentRepository;
    private final PaymentProperties paymentProperties;

    /**
     * GET /api/orders/my-orders — returns full OrderResponse (items, payment status, QR info)
     * so the frontend does not have to call /my-orders/{id} per order.
     */
    @Transactional(readOnly = true)
    public List<OrderResponse> getMyOrders(User user) {
        List<Order> orders = orderRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        if (orders.isEmpty()) return List.of();

        // Latest payment per order, fetched in a single query
        String bankName = paymentProperties.getSepay().getBankName();
        Map<Long, Payment> latestPaymentByOrder = new HashMap<>();
        List<Long> orderIds = orders.stream().map(Order::getId).toList();
        for (Payment p : paymentRepository.findByRefTypeAndRefIdIn("ORDER", orderIds)) {
            latestPaymentByOrder.merge(p.getRefId(), p, (a, b) -> isNewer(b, a) ? b : a);
        }

        return orders.stream()
                .map(o -> {
                    Payment p = latestPaymentByOrder.get(o.getId());
                    return mapToResponse(o, p != null ? PaymentInfoResponse.from(p, bankName) : null);
                })
                .toList();
    }

    private static boolean isNewer(Payment candidate, Payment current) {
        if (candidate.getCreatedAt() != null && current.getCreatedAt() != null
                && !candidate.getCreatedAt().equals(current.getCreatedAt())) {
            return candidate.getCreatedAt().isAfter(current.getCreatedAt());
        }
        return candidate.getId() != null && current.getId() != null && candidate.getId() > current.getId();
    }

    @Transactional(readOnly = true)
    public OrderResponse getMyOrderById(Long orderId, User user) {
        Order order = orderRepository.findByIdAndUserId(orderId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Order not found with id: " + orderId));
        PaymentInfoResponse paymentInfo = paymentRepository
                .findTopByRefTypeAndRefIdOrderByCreatedAtDesc("ORDER", order.getId())
                .map(p -> PaymentInfoResponse.from(p, paymentProperties.getSepay().getBankName()))
                .orElse(null);
        return mapToResponse(order, paymentInfo);
    }

    @Transactional
    public OrderResponse createOrder(OrderRequest req, User user) {
        return createOrder(req, user, null);
    }

    /**
     * Creates an idempotent order: same user + same Idempotency-Key returns the existing order & QR code.
     */
    @Transactional
    public OrderResponse createOrder(OrderRequest req, User user, String idempotencyKey) {
        if (idempotencyKey != null) {
            Optional<Order> existing = orderRepository.findByUserIdAndIdempotencyKey(user.getId(), idempotencyKey);
            if (existing.isPresent()) {
                return toReplayResponse(existing.get());
            }
        }

        // COD is only allowed for accounts whose phone number was verified at the front desk
        String requestedMethod = (req.paymentMethod() == null || req.paymentMethod().isBlank())
                ? "COD" : req.paymentMethod().trim().toUpperCase(Locale.ROOT);
        boolean wantsCod = !"VIETQR".equals(requestedMethod) && !"TRANSFER".equals(requestedMethod);
        if (wantsCod && !user.hasVerifiedPhone()) {
            throw new com.fitness.exception.CodedResponseException(
                    HttpStatus.FORBIDDEN,
                    "PHONE_NOT_VERIFIED",
                    "Cash on delivery (COD) requires phone number verification at the front desk. "
                            + "Please choose VietQR bank transfer to place your order immediately."
            );
        }

        Map<Long, Integer> productQty = mergeItems(req.items());
        Map<Long, Product> productMap = productRepository
                .findAllByIdForUpdate(productQty.keySet())
                .stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));

        Order order = new Order();
        order.setUser(user);
        order.setIdempotencyKey(idempotencyKey);
        order.setReceiverName(req.receiverName().trim());
        order.setPhone(req.phone().trim());
        order.setShippingAddress(req.shippingAddress().trim());
        order.setNote(req.note() == null ? null : req.note().trim());

        BigDecimal subtotal = BigDecimal.ZERO;
        for (Map.Entry<Long, Integer> entry : productQty.entrySet()) {
            Long productId = entry.getKey();
            Integer quantity = entry.getValue();
            Product product = productMap.get(productId);
            if (product == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Product not found with id:" + productId);
            }

            validateProduct(product, quantity);

            BigDecimal unitPrice = product.getPrice();
            BigDecimal itemSubTotal = unitPrice.multiply(BigDecimal.valueOf(quantity));
            subtotal = subtotal.add(itemSubTotal);

            OrderItem orderItem = new OrderItem();
            orderItem.setProduct(product);
            orderItem.setProductName(product.getName());
            orderItem.setQuantity(quantity);
            orderItem.setUnitPrice(unitPrice);
            orderItem.setSubTotal(itemSubTotal);

            order.addItem(orderItem);
            product.decreaseStock(quantity);
        }

        // Calculate discount and consume voucher on the server (never trust client amounts)
        BigDecimal discountAmount = BigDecimal.ZERO;
        String appliedVoucherCode = null;
        ValidateVoucherResponse voucherRes = voucherService.applyAndConsumeVoucher(
                req.voucherCode(), subtotal, "PRODUCT");
        if (voucherRes != null) {
            discountAmount = voucherRes.discountAmount();
            appliedVoucherCode = voucherRes.voucher().code();
        }
        BigDecimal finalTotal = subtotal.subtract(discountAmount).max(BigDecimal.ZERO);

        String rawMethod = (req.paymentMethod() != null && !req.paymentMethod().isBlank())
                ? req.paymentMethod().trim().toUpperCase(Locale.ROOT)
                : "COD";
        String paymentMethod = ("VIETQR".equals(rawMethod) || "TRANSFER".equals(rawMethod)) ? "VIETQR" : "COD";
        boolean isFree = finalTotal.compareTo(BigDecimal.ZERO) == 0;
        boolean isVietQrPending = "VIETQR".equals(paymentMethod) && !isFree;

        order.setSubtotal(subtotal);
        order.setDiscountAmount(discountAmount);
        order.setVoucherCode(appliedVoucherCode);
        order.setTotalAmount(finalTotal);
        order.setPaymentMethod(paymentMethod);

        if (isFree) {
            order.setOrderStatus(Order.OrderStatus.CONFIRMED);
            order.setPaymentStatus(Order.PaymentStatus.PAID);
        } else if (isVietQrPending) {
            order.setOrderStatus(Order.OrderStatus.PENDING);
            order.setPaymentStatus(Order.PaymentStatus.PENDING);
        } else {
            order.setOrderStatus(Order.OrderStatus.PENDING);
            order.setPaymentStatus(Order.PaymentStatus.UNPAID);
        }

        Order savedOrder = orderRepository.save(order);

        PaymentInfoResponse paymentInfo = null;
        if (isVietQrPending) {
            paymentInfo = sePayPaymentService.createVietQrPayment(
                    user, "ORDER", savedOrder.getId(), finalTotal, null);
        } else if (isFree) {
            sePayPaymentService.createImmediatePaidPayment(
                    user, "ORDER", savedOrder.getId(), BigDecimal.ZERO, paymentMethod, null);
        }

        return mapToResponse(savedOrder, paymentInfo);
    }

    private Map<Long, Integer> mergeItems(List<OrderItemRequest> items) {
        if (items == null || items.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Order must contain at least one item");
        }

        Map<Long, Integer> productQty = new LinkedHashMap<>();
        for (OrderItemRequest item : items) {
            if (item == null || item.productId() == null
                    || item.quantity() == null || item.quantity() <= 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Product Quantity must > 0");
            }

            try {
                productQty.merge(item.productId(), item.quantity(), Math::addExact);
            } catch (ArithmeticException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Total quantity is too large");
            }
        }

        productQty.forEach((id, qty) -> {
            if (qty > MAX_QTY_PER_PRODUCT) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Quantity per product mus not exceed " + MAX_QTY_PER_PRODUCT);
            }
        });
        return productQty;
    }

    private void validateProduct(Product product, int quantity) {
        if (product.getProductStatus() == Product.ProductStatus.OUT_OF_STOCK) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Out of stock: " + product.getName());
        }
        if (product.getProductStatus() != Product.ProductStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Product is not available: " + product.getName());
        }
        if (product.getStockQuantity() == null || product.getStockQuantity() < quantity) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Not enough stock for: " + product.getName());
        }
        if (product.getPrice() == null || product.getPrice().signum() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Invalid product price: " + product.getName());
        }
    }

    /**
     * Used when two concurrent requests share the same Idempotency-Key: the second hits a unique constraint,
     * and the controller calls this to return the order created by the first request.
     */
    @Transactional(readOnly = true)
    public Optional<OrderResponse> findByIdempotencyKey(User user, String idempotencyKey) {
        if (idempotencyKey == null) return Optional.empty();
        return orderRepository.findByUserIdAndIdempotencyKey(user.getId(), idempotencyKey)
                .map(this::toReplayResponse);
    }

    private OrderResponse toReplayResponse(Order order) {
        PaymentInfoResponse paymentInfo = paymentRepository
                .findTopByRefTypeAndRefIdOrderByCreatedAtDesc("ORDER", order.getId())
                .map(p -> PaymentInfoResponse.from(p, paymentProperties.getSepay().getBankName()))
                .orElse(null);
        return mapToResponse(order, paymentInfo);
    }

    private OrderResponse mapToResponse(Order order, PaymentInfoResponse paymentInfo) {
        List<OrderResponse.OrderItemResponse> items = order.getItems().stream()
                .map(item -> new OrderResponse.OrderItemResponse(
                        item.getProduct().getId(),
                        item.getProductName(),
                        item.getQuantity(),
                        item.getUnitPrice(),
                        item.getSubTotal()
                ))
                .toList();

        return new OrderResponse(
                order.getId(),
                order.getUser().getFullName(),
                order.getReceiverName(),
                order.getPhone(),
                order.getTotalAmount(),
                order.getShippingAddress(),
                order.getNote(),
                order.getOrderStatus().name(),
                order.getCreatedAt(),
                items,
                order.getSubtotal(),
                order.getDiscountAmount(),
                order.getVoucherCode(),
                order.getPaymentMethod(),
                order.getPaymentStatus() != null ? order.getPaymentStatus().name() : null,
                paymentInfo
        );
    }
}
