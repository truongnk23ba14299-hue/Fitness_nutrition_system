package com.fitness.service;

import com.fitness.dto.TrainerProfileResponse;
import com.fitness.dto.TrainerProfileUpdateRequest;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import com.fitness.service.trainer.TrainerProfileService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TrainerProfileServiceTest {

    @Mock private TrainerRepository trainerRepository;
    @Mock private UserRepository userRepository;

    @InjectMocks
    private TrainerProfileService trainerProfileService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static User user(long id, String email) {
        return User.builder()
                .id(id)
                .fullName("HLV A")
                .email(email)
                .username(email)
                .role("ROLE_TRAINER")
                .status("ACTIVE")
                .build();
    }

    private static Trainer trainer(long id, User user) {
        return Trainer.builder()
                .id(id)
                .user(user)
                .fullName(user.getFullName())
                .avatarUrl("https://cdn/avatar.png")
                .bio("Bio cũ")
                .experienceYears(2)
                .specialty("Yoga")
                .rating(4.8)
                .isActive(true)
                .maxClasses(5)
                .build();
    }

    // ---------------------------------------------------------------
    // updateMyProfile
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRP-01 updateMyProfile_valid_updated — cập nhật bio (trim) + số năm kinh nghiệm, trả DTO mới")
    void updateMyProfile_valid_updated() {
        User u = user(5L, "hlv@fit.vn");
        Trainer t = trainer(3L, u);
        when(userRepository.findByLoginId("hlv@fit.vn")).thenReturn(Optional.of(u));
        when(trainerRepository.findByUser_Id(5L)).thenReturn(Optional.of(t));
        when(trainerRepository.save(any(Trainer.class))).thenAnswer(inv -> inv.getArgument(0));

        TrainerProfileResponse res = trainerProfileService.updateMyProfile(
                "hlv@fit.vn", new TrainerProfileUpdateRequest("   Bio mới   ", 8));

        assertThat(t.getBio()).isEqualTo("Bio mới");
        assertThat(t.getExperienceYears()).isEqualTo(8);
        assertThat(res.trainerId()).isEqualTo(3L);
        assertThat(res.userId()).isEqualTo(5L);
        assertThat(res.email()).isEqualTo("hlv@fit.vn");
        assertThat(res.bio()).isEqualTo("Bio mới");
        assertThat(res.experienceYears()).isEqualTo(8);
        assertThat(res.specialty()).isEqualTo("Yoga");
    }

    // ---------------------------------------------------------------
    // getMyProfile
    // ---------------------------------------------------------------
    @Test
    @DisplayName("TRP-02 getMyProfile_noProfile_docsSay404_actual403 — tài khoản tồn tại nhưng chưa gắn hồ sơ HLV thì code ném FORBIDDEN")
    void getMyProfile_noProfile_404() {
        User u = user(5L, "hlv@fit.vn");
        when(userRepository.findByLoginId("hlv@fit.vn")).thenReturn(Optional.of(u));
        when(trainerRepository.findByUser_Id(5L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> trainerProfileService.getMyProfile("hlv@fit.vn"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("chưa được liên kết với hồ sơ huấn luyện viên");
    }
}
