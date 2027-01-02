package com.fitness.service.trainer;

import com.fitness.dto.booking.BookingResponse;
import com.fitness.dto.booking.RescheduleBookingRequest;
import com.fitness.dto.booking.UpdateBookingStatusRequest;
import com.fitness.model.Booking;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.BookingRepository;
import com.fitness.repository.NotificationRepository;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.TrainerBlockedSlotRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.TrainerReviewRepository;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Receptionist actions on PT bookings: confirm, reject, reschedule. */
@ExtendWith(MockitoExtension.class)
class TrainerBookingServiceTest {

    private static final String STAFF_EMAIL = "staff@gym.com";

    @Mock private BookingRepository bookings;
    @Mock private TrainerRepository trainers;
    @Mock private UserRepository users;
    @Mock private TrainerReviewRepository reviews;
    @Mock private TrainerBlockedSlotRepository blockedSlots;
    @Mock private NotificationRepository notifications;
    @Mock private PackageEnrollmentRepository enrollments;

    @InjectMocks
    private TrainerBookingService service;

    private static User user(long id, String email, String role) {
        return User.builder().id(id).fullName("User " + id).email(email).username(email)
                .role(role).status("ACTIVE").build();
    }

    private Booking givenPendingBooking() {
        Booking booking = Booking.builder().id(20L)
                .user(user(7L, "client@gym.com", "ROLE_CLIENT"))
                .trainer(Trainer.builder().id(1L).fullName("PT 1").maxClasses(5).build())
                .bookingDateTime(LocalDate.now().plusDays(2).atTime(8, 0))
                .timeSlot("08:00-09:30").scheduleDays("MON,WED,FRI").durationWeeks(4)
                .status("PENDING").build();
        when(users.findByLoginId(STAFF_EMAIL))
                .thenReturn(Optional.of(user(3L, STAFF_EMAIL, "ROLE_STAFF")));
        when(bookings.findByIdWithDetails(20L)).thenReturn(Optional.of(booking));
        when(bookings.save(any(Booking.class))).thenAnswer(inv -> inv.getArgument(0));
        return booking;
    }

    @Test
    @DisplayName("Staff confirms a pending booking")
    void staffConfirms() {
        givenPendingBooking();

        BookingResponse response = service.updateStatus(20L, new UpdateBookingStatusRequest("CONFIRMED"), STAFF_EMAIL);

        assertThat(response.status()).isEqualTo("CONFIRMED");
        assertThat(response.approvedByName()).isEqualTo("User 3");
    }

    @Test
    @DisplayName("Staff rejects a pending booking with a reason")
    void staffRejects() {
        givenPendingBooking();

        BookingResponse response = service.updateStatus(
                20L, new UpdateBookingStatusRequest("REJECTED", " Trainer on leave "), STAFF_EMAIL);

        assertThat(response.status()).isEqualTo("REJECTED");
        assertThat(response.rejectReason()).isEqualTo("Trainer on leave");
    }

    @Test
    @DisplayName("Staff reschedules: new slot, days and end date; status is kept")
    void staffReschedules() {
        givenPendingBooking();
        LocalDate newStart = LocalDate.now().plusDays(10);

        BookingResponse response = service.reschedule(20L,
                new RescheduleBookingRequest(newStart.atTime(18, 0), "18:00-19:30", "TUE,THU,SAT"), STAFF_EMAIL);

        assertThat(response.bookingDateTime()).isEqualTo(newStart.atTime(18, 0));
        assertThat(response.timeSlot()).isEqualTo("18:00-19:30");
        assertThat(response.scheduleDays()).isEqualTo("TUE,THU,SAT");
        assertThat(response.endDate()).isEqualTo(newStart.plusWeeks(4));
        assertThat(response.status()).isEqualTo("PENDING");
    }

    @Test
    @DisplayName("Client cannot use the staff status action -> 403")
    void client_forbidden() {
        when(users.findByLoginId("client@gym.com"))
                .thenReturn(Optional.of(user(7L, "client@gym.com", "ROLE_CLIENT")));

        assertThatThrownBy(() -> service.updateStatus(
                20L, new UpdateBookingStatusRequest("CONFIRMED"), "client@gym.com"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
        verify(bookings, never()).save(any());
    }
}
