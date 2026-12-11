package com.fitness.controller.shop;
import com.fitness.dto.shop.OrderRequest;
import com.fitness.dto.shop.OrderResponse;
import com.fitness.model.User;
import com.fitness.service.shop.OrderService;
import com.fitness.service.util.IdempotencyKeys;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.access.prepost.PreAuthorize;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor

public class OrderController {
    private final OrderService orderService;

    @PostMapping
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public ResponseEntity<OrderResponse> createOrder(
            @Valid @RequestBody OrderRequest req,
            @AuthenticationPrincipal User user,
            @RequestHeader(value = IdempotencyKeys.HEADER, required = false) String rawKey){
        String key = IdempotencyKeys.normalize(rawKey);
        try {
            OrderResponse response = orderService.createOrder(req, user, key);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            // Request trùng key đến đồng thời: trả lại đơn của request trước
            return orderService.findByIdempotencyKey(user, key)
                    .map(ResponseEntity::ok)
                    .orElseThrow(() -> e);
        }
    }

    @GetMapping("/my-orders")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public ResponseEntity<List<OrderResponse>> findAllByUser(@AuthenticationPrincipal User user){
        return ResponseEntity.ok(orderService.getMyOrders(user));
    }

    @GetMapping("/my-orders/{id}")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public ResponseEntity<OrderResponse> findByIdAndUserId(@PathVariable Long id, @AuthenticationPrincipal User user){
        return ResponseEntity.ok(orderService.getMyOrderById(id, user));
    }
}
