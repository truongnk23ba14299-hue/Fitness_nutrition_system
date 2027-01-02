package com.fitness.controller.admin;

import com.fitness.dto.booking.BookPtRequest;
import com.fitness.dto.booking.BookingResponse;
import com.fitness.dto.booking.UpdateBookingStatusRequest;
import com.fitness.dto.booking.RescheduleBookingRequest;
import com.fitness.service.trainer.TrainerBookingService;
import jakarta.validation.Valid;
import com.fitness.service.booking.BookingService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@RestController
@RequestMapping("/api/admin/bookings")
@PreAuthorize("hasAnyRole('ADMIN', 'STAFF')")
public class AdminBookingController {

    private final BookingService bookingService;
    private final TrainerBookingService trainerBookingService;

    public AdminBookingController(BookingService bookingService, TrainerBookingService trainerBookingService) {
        this.bookingService = bookingService;
        this.trainerBookingService = trainerBookingService;
    }

    /**
     * API Endpoint: GET /api/admin/bookings
     * Cho phép Quản trị viên (Admin) và Lễ tân xem toàn bộ danh sách các ca đặt lịch PT.
     * Hỗ trợ các bộ lọc tuỳ chọn: status, trainerId, userId, date, year + month.
     * Mặc định chỉ trả về các ca bắt đầu trong tháng hiện tại; truyền allMonths=true để bỏ lọc tháng.
     *
     * @param status Trạng thái (PENDING, CONFIRMED, CANCELLED, ...)
     * @param trainerId ID Huấn luyện viên
     * @param userId ID Học viên
     * @param date Ngày diễn ra ca tập (YYYY-MM-DD)
     * @param year Năm cần xem (đi kèm month)
     * @param month Tháng cần xem, 1-12 (đi kèm year)
     * @param allMonths true = không lọc theo tháng
     * @param authentication Thông tin phiên đăng nhập
     * @return Danh sách BookingResponse
     */
    @GetMapping
    public ResponseEntity<List<BookingResponse>> getAllBookings(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long trainerId,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            @RequestParam(defaultValue = "false") boolean allMonths,
            Authentication authentication
    ) {
        String email = (authentication != null && authentication.isAuthenticated() && !"anonymousUser".equals(authentication.getPrincipal()))
                ? authentication.getName()
                : null;
        List<BookingResponse> bookings = bookingService.getAdminBookings(status, trainerId, userId, date, resolveMonth(year, month, date, allMonths), email);
        return ResponseEntity.ok(bookings);
    }

    /** null = không lọc theo tháng (allMonths hoặc đã lọc theo một ngày cụ thể). */
    private static YearMonth resolveMonth(Integer year, Integer month, LocalDate date, boolean allMonths) {
        if ((year == null) != (month == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "year and month must be provided together");
        }
        if (year != null) {
            if (year < 2000 || year > 2100 || month < 1 || month > 12) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid year or month");
            }
            return YearMonth.of(year, month);
        }
        return allMonths || date != null ? null : YearMonth.now();
    }

    // POST /api/admin/bookings - lễ tân/admin đặt lịch PT cho học viên, CONFIRMED ngay
    @PostMapping
    public ResponseEntity<BookingResponse> createBooking(
            @Valid @RequestBody BookPtRequest request, Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(bookingService.createConfirmedBookingByStaff(request, authentication.getName()));
    }

    // PUT /api/admin/bookings/{id}/status
    @PutMapping("/{id}/status")
    public ResponseEntity<BookingResponse> updateBookingStatus(@PathVariable Long id,
            @Valid @RequestBody UpdateBookingStatusRequest request, Authentication authentication) {
        return ResponseEntity.ok(trainerBookingService.updateStatus(id, request, authentication.getName()));
    }

    // PUT /api/admin/bookings/{id}/reschedule
    @PutMapping("/{id}/reschedule")
    public ResponseEntity<BookingResponse> rescheduleBooking(@PathVariable Long id,
            @Valid @RequestBody RescheduleBookingRequest request, Authentication authentication) {
        return ResponseEntity.ok(trainerBookingService.reschedule(id, request, authentication.getName()));
    }
}
