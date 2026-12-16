package com.fitness.controller.trainer;

import com.fitness.dto.booking.BookingResponse;
import com.fitness.dto.booking.CompleteBookingRequest;
import com.fitness.dto.booking.TrainerScheduleResponse;
import com.fitness.dto.booking.UpdateBookingStatusRequest;
import com.fitness.dto.trainer.BlockedSlotRequest;
import com.fitness.service.trainer.TrainerBookingService;
import com.fitness.service.booking.TrainerService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/trainer")
@CrossOrigin(origins = "*")
public class TrainerBookingController {
    private final TrainerBookingService service;
    private final TrainerService trainerService;

    public TrainerBookingController(TrainerBookingService service, TrainerService trainerService) {
        this.service = service;
        this.trainerService = trainerService;
    }

    // GET /api/trainer/bookings
    @GetMapping("/bookings")
    public ResponseEntity<List<BookingResponse>> getMyTrainerBookings(Authentication auth) {
        return ResponseEntity.ok(service.getTrainerBookings(auth.getName()));
    }

    // GET /api/trainer/schedule?date=YYYY-MM-DD — lịch dạy nội bộ (kèm đầy đủ tên học viên & sức chứa lớp)
    @GetMapping("/schedule")
    public ResponseEntity<TrainerScheduleResponse> getMySchedule(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            Authentication auth) {
        return ResponseEntity.ok(trainerService.getTrainerScheduleForOwner(auth.getName(), date));
    }

    // PUT /api/trainer/bookings/{id}/status — HLV xác nhận (CONFIRMED) hoặc từ chối (REJECTED) yêu cầu của học viên
    @PutMapping("/bookings/{id}/status")
    public ResponseEntity<BookingResponse> updateBookingStatus(@PathVariable Long id,
                                                               @Valid @RequestBody UpdateBookingStatusRequest request, Authentication auth) {
        return ResponseEntity.ok(service.updateStatusByTrainer(id, request, auth.getName()));
    }

    // PUT /api/trainer/bookings/{id}/complete
    @PutMapping("/bookings/{id}/complete")
    public ResponseEntity<BookingResponse> complete(@PathVariable Long id,
                                                    @Valid @RequestBody(required = false) CompleteBookingRequest request, Authentication auth) {
        return ResponseEntity.ok(service.completeBooking(id, request, auth.getName()));
    }

    // PUT /api/trainer/schedule/blocked-slots
    @PutMapping("/schedule/blocked-slots")
    public ResponseEntity<String> updateBlockedSlot(@Valid @RequestBody BlockedSlotRequest request, Authentication auth) {
        return ResponseEntity.ok(service.updateBlockedSlot(request, auth.getName()));
    }
}
