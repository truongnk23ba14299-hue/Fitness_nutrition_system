package com.fitness.service;

import com.fitness.repository.BookingRepository;
import com.fitness.repository.TrainerClientRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TrainerRelationshipServiceTest {

    @Mock private TrainerClientRepository trainerClientRepository;
    @Mock private BookingRepository bookingRepository;

    @InjectMocks
    private TrainerRelationshipService trainerRelationshipService;

    // ---------------------------------------------------------------
    // isManagedClient: package subscription (trainer_client)
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRR-01 isManagedClient_viaTrainerClient_true — a client assigned to a trainer through a package subscription is considered a managed client; booking does not need to be checked")
    void isManagedClient_viaTrainerClient_true() {
        when(trainerClientRepository.existsByTrainer_IdAndUser_Id(3L, 11L)).thenReturn(true);

        boolean managed = trainerRelationshipService.isManagedClient(3L, 11L);

        assertThat(managed).isTrue();
        verify(bookingRepository, never())
                .existsByTrainer_IdAndUser_IdAndStatusIn(anyLong(), anyLong(), any());
    }

    // ---------------------------------------------------------------
    // isManagedClient: CONFIRMED/COMPLETED booking
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRR-02 isManagedClient_viaActiveBooking_true — even without a package subscription, a CONFIRMED/COMPLETED booking still makes the client a managed client")
    void isManagedClient_viaActiveBooking_true() {
        when(trainerClientRepository.existsByTrainer_IdAndUser_Id(3L, 12L)).thenReturn(false);
        when(bookingRepository.existsByTrainer_IdAndUser_IdAndStatusIn(
                3L, 12L, TrainerRelationshipService.MANAGED_BOOKING_STATUSES)).thenReturn(true);

        boolean managed = trainerRelationshipService.isManagedClient(3L, 12L);

        assertThat(managed).isTrue();
        verify(bookingRepository).existsByTrainer_IdAndUser_IdAndStatusIn(
                3L, 12L, TrainerRelationshipService.MANAGED_BOOKING_STATUSES);
    }

    // ---------------------------------------------------------------
    // isManagedClient: no relationship
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRR-03 isManagedClient_noRelation_false — returns false when there is no package subscription and no valid booking")
    void isManagedClient_noRelation_false() {
        when(trainerClientRepository.existsByTrainer_IdAndUser_Id(3L, 13L)).thenReturn(false);
        when(bookingRepository.existsByTrainer_IdAndUser_IdAndStatusIn(
                3L, 13L, TrainerRelationshipService.MANAGED_BOOKING_STATUSES)).thenReturn(false);

        boolean managed = trainerRelationshipService.isManagedClient(3L, 13L);

        assertThat(managed).isFalse();
    }
}