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
    // isManagedClient: gói tập (trainer_client)
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRR-01 isManagedClient_viaTrainerClient_true — có đăng ký gói tập gán HLV thì là học viên quản lý, không cần xét booking")
    void isManagedClient_viaTrainerClient_true() {
        when(trainerClientRepository.existsByTrainer_IdAndUser_Id(3L, 11L)).thenReturn(true);

        boolean managed = trainerRelationshipService.isManagedClient(3L, 11L);

        assertThat(managed).isTrue();
        verify(bookingRepository, never())
                .existsByTrainer_IdAndUser_IdAndStatusIn(anyLong(), anyLong(), any());
    }

    // ---------------------------------------------------------------
    // isManagedClient: booking CONFIRMED/COMPLETED
    // ---------------------------------------------------------------
}
