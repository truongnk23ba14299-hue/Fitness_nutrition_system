package com.fitness.dto.booking;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record BookPtRequest(
        @Positive(message = "userId phải lớn hơn 0")
        Long userId,

        @NotNull(message = "trainerId không được để trống")
        @Positive(message = "trainerId phải lớn hơn 0")
        Long trainerId,

        // Tương thích ngược nếu client gửi bookingDateTime trực tiếp
        LocalDateTime bookingDateTime,

        // Mô hình khóa tập PT: khung giờ cố định (VD: "08:00-09:30"), lịch tuần ("MON,WED,FRI"), số tuần
        @Size(max = 20, message = "Khung giờ không hợp lệ")
        String timeSlot,

        @Size(max = 40, message = "Lịch tuần không hợp lệ")
        String scheduleDays,

        @Min(value = 1, message = "Thời lượng khóa tối thiểu 1 tuần")
        @Max(value = 52, message = "Thời lượng khóa tối đa 52 tuần")
        Integer durationWeeks,

        LocalDate startDate,

        @Size(max = 1000, message = "Ghi chú tối đa 1000 ký tự")
        String note
) {}
