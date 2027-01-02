package com.fitness.controller.admin;

import com.fitness.service.booking.BookingService;
import com.fitness.service.trainer.TrainerBookingService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class AdminBookingControllerTest {

    private static final String EMAIL = "staff@gym.com";
    private static final Authentication AUTH =
            new UsernamePasswordAuthenticationToken(EMAIL, null, List.of());

    @Mock private BookingService bookingService;
    @Mock private TrainerBookingService trainerBookingService;

    @InjectMocks
    private AdminBookingController controller;

    @Test
    @DisplayName("No filters -> all trainers, all clients, current month")
    void list_defaultsToCurrentMonth() {
        controller.getAllBookings(null, null, null, null, null, null, false, AUTH);

        verify(bookingService).getAdminBookings(null, null, null, null, YearMonth.now(), EMAIL);
    }

    @Test
    @DisplayName("Explicit filters are passed through")
    void list_explicitFilters() {
        controller.getAllBookings("PENDING", 1L, 7L, null, 2026, 12, false, AUTH);

        verify(bookingService).getAdminBookings("PENDING", 1L, 7L, null, YearMonth.of(2026, 12), EMAIL);
    }

    @Test
    @DisplayName("allMonths=true -> no month filter")
    void list_allMonths() {
        controller.getAllBookings(null, null, null, null, null, null, true, AUTH);

        verify(bookingService).getAdminBookings(null, null, null, null, null, EMAIL);
    }

    @Test
    @DisplayName("Filtering by a specific date is not restricted to the current month")
    void list_dateDisablesDefaultMonth() {
        LocalDate date = LocalDate.of(2026, 1, 5);

        controller.getAllBookings(null, null, null, date, null, null, false, AUTH);

        verify(bookingService).getAdminBookings(null, null, null, date, null, EMAIL);
    }

    @Test
    @DisplayName("Only one of year/month, or month out of range -> 400")
    void list_invalidMonth_badRequest() {
        assertBadRequest(2026, null);
        assertBadRequest(null, 5);
        assertBadRequest(2026, 13);
        verifyNoInteractions(bookingService);
    }

    private void assertBadRequest(Integer year, Integer month) {
        assertThatThrownBy(() -> controller.getAllBookings(null, null, null, null, year, month, false, AUTH))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
