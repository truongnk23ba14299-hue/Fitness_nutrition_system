package com.fitness.service.admin;

import com.fitness.exception.ResourceNotFoundException;
import com.fitness.dto.admin.AdminOrderResponse;
import com.fitness.model.Order;
import com.fitness.model.Payment;
import com.fitness.repository.OrderRepository;
import com.fitness.repository.PaymentRepository;
import com.fitness.repository.ProductRepository;
import com.fitness.service.payment.SePayPaymentService;
import com.fitness.service.shop.VoucherService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AdminOrderService {
    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final ProductRepository productRepository;
    private final SePayPaymentService sePayPaymentService;
    private final VoucherService voucherService;

    private static final Map<Order.OrderStatus, Set<Order.OrderStatus>> ALLOWED_TRANSITIONS = Map.of(
            Order.OrderStatus.PENDING, Set.of(
                    Order.OrderStatus.CONFIRMED,
                    Order.OrderStatus.CANCELLED
            ),
            Order.OrderStatus.CONFIRMED, Set.of(
                    Order.OrderStatus.PENDING,
                    Order.OrderStatus.SHIPPING,
                    Order.OrderStatus.CANCELLED
            ),
            Order.OrderStatus.SHIPPING, Set.of(
                    Order.OrderStatus.CONFIRMED,
                    Order.OrderStatus.DELIVERED,
                    Order.OrderStatus.COMPLETED
            ),
            Order.OrderStatus.DELIVERED, Set.of(
                    Order.OrderStatus.SHIPPING,
                    Order.OrderStatus.COMPLETED
            ),
            Order.OrderStatus.COMPLETED, Set.of(
                    Order.OrderStatus.SHIPPING,
                    Order.OrderStatus.DELIVERED
            ),
            Order.OrderStatus.CANCELLED, Set.of()
    );

    // Xem toàn bộ đơn hàng trong phòng gym (lọc theo PENDING, COMPLETED,...)
    @Transactional(readOnly = true)
    public List<AdminOrderResponse> getAllOrders(Order.OrderStatus status) {
        List<Order> orders = (status == null)
                ? orderRepository.findAllByOrderByCreatedAtDesc()
                : orderRepository.findByOrderStatusOrderByCreatedAtDesc(status);

        return orders.stream()
                .map(AdminOrderResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminOrderResponse getOrderById(Long id) {
        return AdminOrderResponse.fromEntity(findOrThrow(id));
    }

    // Duyệt đơn hàng: tiến từng bước hoặc lùi 1 bước về trạng thái trước đó
    @Transactional
    public AdminOrderResponse updateOrderStatus(Long id, Order.OrderStatus target) {
        Order order = orderRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng với id: " + id));

        Order.OrderStatus oldStatus = order.getOrderStatus();
        if (oldStatus == target) {
            throw new IllegalArgumentException("Đơn hàng đã ở trạng thái " + target);
        }

        Set<Order.OrderStatus> allowed = ALLOWED_TRANSITIONS.getOrDefault(oldStatus, Set.of());
        if (!allowed.contains(target)) {
            throw new IllegalArgumentException(
                    "Không thể chuyển đơn hàng về " + target + " từ trạng thái " + oldStatus
            );
        }

        if (target == Order.OrderStatus.CANCELLED) {
            productRepository.findAllByOrderIdForUpdate(order.getId());
            order.getItems().forEach(i -> i.getProduct().increaseStock(i.getQuantity()));
            order.setOrderStatus(Order.OrderStatus.CANCELLED);

            paymentRepository.findTopByRefTypeAndRefIdOrderByCreatedAtDesc("ORDER", order.getId())
                    .ifPresent(payment -> {
                        if ("PENDING".equals(payment.getStatus())) {
                            payment.setStatus("CANCELLED");
                            paymentRepository.save(payment);
                        }
                    });
            order.setPaymentStatus(order.getPaymentStatus() == Order.PaymentStatus.PAID
                    ? Order.PaymentStatus.REFUNDED
                    : Order.PaymentStatus.UNPAID);
            voucherService.releaseVoucher(order.getVoucherCode());
            return AdminOrderResponse.fromEntity(orderRepository.save(order));
        }

        order.setOrderStatus(target);

        if (target == Order.OrderStatus.COMPLETED && order.getPaymentStatus() != Order.PaymentStatus.PAID) {
            order.setPaymentStatus(Order.PaymentStatus.PAID);
            var existingPaymentOpt = paymentRepository.findTopByRefTypeAndRefIdOrderByCreatedAtDesc("ORDER", order.getId());
            if (existingPaymentOpt.isPresent()) {
                Payment payment = existingPaymentOpt.get();
                if (!"PAID".equals(payment.getStatus())) {
                    payment.setStatus("PAID");
                    payment.setPaidAt(LocalDateTime.now());
                    paymentRepository.save(payment);
                }
            } else {
                String method = order.getPaymentMethod() != null ? order.getPaymentMethod() : "COD";
                sePayPaymentService.createImmediatePaidPayment(
                        order.getUser(), "ORDER", order.getId(), order.getTotalAmount(), method, null);
            }
        } else if (oldStatus == Order.OrderStatus.COMPLETED
                && target != Order.OrderStatus.COMPLETED
                && "COD".equalsIgnoreCase(order.getPaymentMethod())) {
            order.setPaymentStatus(Order.PaymentStatus.UNPAID);
        }

        return AdminOrderResponse.fromEntity(orderRepository.save(order));
    }

    private Order findOrThrow(Long id) {
        return orderRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng với id: " + id));
    }
}