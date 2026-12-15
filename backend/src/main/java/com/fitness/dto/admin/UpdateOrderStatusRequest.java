package com.fitness.dto.admin;

import com.fitness.model.Order;
import jakarta.validation.constraints.NotNull;

public record UpdateOrderStatusRequest(
        @NotNull(message = "Order status cannot be null")
        Order.OrderStatus status
){
}