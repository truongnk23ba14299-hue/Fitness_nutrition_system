package com.fitness.service.booking;

import com.fitness.dto.booking.BookPtRequest;
import com.fitness.dto.booking.BookPtResponse;
import com.fitness.dto.booking.BookingResponse;
import com.fitness.model.Booking;
import com.fitness.model.Notification;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.BookingRepository;
import com.fitness.repository.NotificationRepository;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.SystemSettingRepository;
import com.fitness.repository.TrainerBlockedSlotRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BookingServiceTest {

    private static final String STAFF_EMAIL = "staff@gym.com";
    private static final String CLIENT_EMAIL = "client@gym.com";

    @Mock private BookingRepository bookingRepository;
    @Mock private TrainerRepository trainerRepository;
    @Mock private UserRepository userRepository;
    @Mock private TrainerBlockedSlotRepository trainerBlockedSlotRepository;
    @Mock private SystemSettingRepository systemSettingRepository;
    @Mock private NotificationRepository notificationRepository;
    @Mock private PackageEnrollmentRepository packageEnrollmentRepository;

    @InjectMocks
    private BookingService bookingService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static User user(long id, String email, String role) {
        return User.builder().id(id).fullName("User " + id).email(email).username(email)
                .role(role).status("ACTIVE").build();
    }

    private final User staff = user(3L, STAFF_EMAIL, "ROLE_STAFF");
    private final User client = user(7L, CLIENT_EMAIL, "ROLE_CLIENT");
    private final Trainer trainer = trainer(1L);

    private static Trainer trainer(long id) {
        return Trainer.builder().id(id).fullName("PT " + id).isActive(true).maxClasses(5)
                .user(user(100 + id, "pt" + id + "@gym.com", "ROLE_TRAINER")).build();
    }

    private static BookPtRequest request(Long userId) {
        return new BookPtRequest(userId, 1L, null, "08:00-09:30", "MON,WED,FRI", 4,
                LocalDate.now().plusDays(3), "note");
    }

    private static Booking booking(long id, User user, Trainer trainer, String status) {
        return Booking.builder().id(id).user(user).trainer(trainer).status(status)
                .bookingDateTime(LocalDate.now().plusDays(3).atTime(8, 0))
                .timeSlot("08:00-09:30").scheduleDays("MON,WED,FRI")
                .endDate(LocalDate.now().plusDays(31)).build();
    }

    private void givenSaveAssignsId() {
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv -> {
            Booking b = inv.getArgument(0);
            b.setId(50L);
            return b;
        });
    }

    private static void assertStatus(Throwable t, HttpStatus status) {
        assertThat(((ResponseStatusException) t).getStatusCode()).isEqualTo(status);
    }

    // ---------------------------------------------------------------
    // createConfirmedBookingByStaff
    // ---------------------------------------------------------------
    @Test
    @DisplayName("Staff creates a booking -> CONFIRMED immediately, approver recorded, client and trainer notified")
    void createByStaff_isConfirmedImmediately() {
        when(userRepository.findByLoginId(STAFF_EMAIL)).thenReturn(Optional.of(staff));
        when(userRepository.findById(7L)).thenReturn(Optional.of(client));
        when(trainerRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(trainer));
        givenSaveAssignsId();

        BookingResponse response = bookingService.createConfirmedBookingByStaff(request(7L), STAFF_EMAIL);

        assertThat(response.status()).isEqualTo("CONFIRMED");
        assertThat(response.userId()).isEqualTo(7L);
        assertThat(response.trainerId()).isEqualTo(1L);
        assertThat(response.approvedByName()).isEqualTo(staff.getFullName());

        ArgumentCaptor<Notification> sent = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository, times(2)).save(sent.capture());
        assertThat(sent.getAllValues()).extracting(Notification::getUser)
                .containsExactly(client, trainer.getUser());
    }

    @Test
    @DisplayName("Client or trainer cannot use the staff creation flow -> 403")
    void createByStaff_nonStaff_forbidden() {
        when(userRepository.findByLoginId(CLIENT_EMAIL)).thenReturn(Optional.of(client));

        assertThatThrownBy(() -> bookingService.createConfirmedBookingByStaff(request(7L), CLIENT_EMAIL))
                .satisfies(t -> assertStatus(t, HttpStatus.FORBIDDEN));
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("Missing client -> 400 instead of silently booking for the staff member")
    void createByStaff_missingClient_badRequest() {
        when(userRepository.findByLoginId(STAFF_EMAIL)).thenReturn(Optional.of(staff));

        assertThatThrownBy(() -> bookingService.createConfirmedBookingByStaff(request(null), STAFF_EMAIL))
                .satisfies(t -> assertStatus(t, HttpStatus.BAD_REQUEST));
        verify(bookingRepository, never()).save(any());
    }

    @ParameterizedTest
    @ValueSource(strings = {"ROLE_ADMIN", "ROLE_STAFF", "ROLE_TRAINER"})
    @DisplayName("Target account is not a client -> 400")
    void createByStaff_targetNotClient_badRequest(String role) {
        when(userRepository.findByLoginId(STAFF_EMAIL)).thenReturn(Optional.of(staff));
        when(userRepository.findById(9L)).thenReturn(Optional.of(user(9L, "other@gym.com", role)));

        assertThatThrownBy(() -> bookingService.createConfirmedBookingByStaff(request(9L), STAFF_EMAIL))
                .satisfies(t -> assertStatus(t, HttpStatus.BAD_REQUEST));
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("Locked client -> 400")
    void createByStaff_lockedClient_badRequest() {
        client.setStatus("LOCKED");
        when(userRepository.findByLoginId(STAFF_EMAIL)).thenReturn(Optional.of(staff));
        when(userRepository.findById(7L)).thenReturn(Optional.of(client));

        assertThatThrownBy(() -> bookingService.createConfirmedBookingByStaff(request(7L), STAFF_EMAIL))
                .satisfies(t -> assertStatus(t, HttpStatus.BAD_REQUEST));
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("Staff cannot bypass the trainer's schedule conflict check -> 409")
    void createByStaff_trainerConflict() {
        when(userRepository.findByLoginId(STAFF_EMAIL)).thenReturn(Optional.of(staff));
        when(userRepository.findById(7L)).thenReturn(Optional.of(client));
        when(trainerRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(trainer));
        when(bookingRepository.findByTrainer_IdAndStatusInOrderByBookingDateTimeAsc(any(), any()))
                .thenReturn(List.of(booking(10L, user(8L, "b@gym.com", "ROLE_CLIENT"), trainer, "CONFIRMED")));

        assertThatThrownBy(() -> bookingService.createConfirmedBookingByStaff(request(7L), STAFF_EMAIL))
                .satisfies(t -> assertStatus(t, HttpStatus.CONFLICT));
        verify(bookingRepository, never()).save(any());
    }

    // ---------------------------------------------------------------
    // createPtBooking (client flow must stay unchanged)
    // ---------------------------------------------------------------
    @Test
    @DisplayName("Client self-booking still starts as PENDING without an approver")
    void createPtBooking_client_staysPending() {
        when(userRepository.findByLoginId(CLIENT_EMAIL)).thenReturn(Optional.of(client));
        when(trainerRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(trainer));
        givenSaveAssignsId();

        BookPtResponse response = bookingService.createPtBooking(request(null), CLIENT_EMAIL);

        assertThat(response.status()).isEqualTo("PENDING");
        ArgumentCaptor<Booking> saved = ArgumentCaptor.forClass(Booking.class);
        verify(bookingRepository).save(saved.capture());
        assertThat(saved.getValue().getApprovedBy()).isNull();
    }

    // ---------------------------------------------------------------
    // getAdminBookings
    // ---------------------------------------------------------------
    @Test
    @DisplayName("Month filter queries [first day, first day of next month), across the year boundary")
    void getAdminBookings_monthRange() {
        when(userRepository.findByLoginId(STAFF_EMAIL)).thenReturn(Optional.of(staff));
        LocalDateTime start = LocalDateTime.of(2026, 12, 1, 0, 0);
        LocalDateTime end = LocalDateTime.of(2027, 1, 1, 0, 0);
        when(bookingRepository
                .findByBookingDateTimeGreaterThanEqualAndBookingDateTimeLessThanOrderByBookingDateTimeDesc(start, end))
                .thenReturn(List.of(booking(1L, client, trainer, "CONFIRMED")));

        List<BookingResponse> result = bookingService.getAdminBookings(
                null, null, null, null, YearMonth.of(2026, 12), STAFF_EMAIL);

        assertThat(result).extracting(BookingResponse::id).containsExactly(1L);
        verify(bookingRepository, never()).findAllByOrderByBookingDateTimeDesc();
    }

    @Test
    @DisplayName("Trainer and client filters combine; no month -> all bookings are considered")
    void getAdminBookings_trainerAndClientFilters() {
        User otherClient = user(8L, "b@gym.com", "ROLE_CLIENT");
        when(userRepository.findByLoginId(STAFF_EMAIL)).thenReturn(Optional.of(staff));
        when(bookingRepository.findAllByOrderByBookingDateTimeDesc()).thenReturn(List.of(
                booking(1L, client, trainer, "CONFIRMED"),
                booking(2L, otherClient, trainer, "CONFIRMED"),
                booking(3L, client, trainer(2L), "PENDING")));

        assertThat(bookingService.getAdminBookings(null, 1L, 7L, null, null, STAFF_EMAIL))
                .extracting(BookingResponse::id).containsExactly(1L);
        assertThat(bookingService.getAdminBookings(null, null, null, null, null, STAFF_EMAIL)).hasSize(3);
    }

    @Test
    @DisplayName("Client cannot list gym-wide bookings -> 403")
    void getAdminBookings_client_forbidden() {
        when(userRepository.findByLoginId(CLIENT_EMAIL)).thenReturn(Optional.of(client));

        assertThatThrownBy(() -> bookingService.getAdminBookings(null, null, null, null, null, CLIENT_EMAIL))
                .satisfies(t -> assertStatus(t, HttpStatus.FORBIDDEN));
    }
}
