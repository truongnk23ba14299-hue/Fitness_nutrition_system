package com.fitness.dto.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ResolveBankTransactionRequest(
        @NotBlank(message = "Vui lòng chọn cách xử lý")
        @Pattern(regexp = "REACTIVATED|REFUNDED", message = "Cách xử lý chỉ nhận REACTIVATED hoặc REFUNDED")
        String action,

        @Size(max = 1000, message = "Ghi chú tối đa 1000 ký tự")
        String note
) {}
