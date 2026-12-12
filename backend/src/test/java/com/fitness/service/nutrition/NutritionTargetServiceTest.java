package com.fitness.service.nutrition;

import com.fitness.dto.nutrition.NutritionTargetRequest;
import com.fitness.dto.nutrition.NutritionTargetResponse;
import com.fitness.model.NutritionTarget;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.NutritionTargetRepository;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import com.fitness.service.booking.TrainerRelationshipService;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NutritionTargetServiceTest {

    @Mock private NutritionTargetRepository nutritionTargetRepository;
    @Mock private UserRepository userRepository;
    @Mock private TrainerRepository trainerRepository;
    @Mock private TrainerRelationshipService trainerRelationshipService;

    @InjectMocks
    private NutritionTargetService nutritionTargetService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static User user(Long id, String role, String fullName) {
        return User.builder()
                .id(id)
                .fullName(fullName)
                .email("user" + id + "@fit.vn")
                .role(role)
                .status("ACTIVE")
                .build();
    }

    private static Trainer trainer(Long id, User owner) {
        return Trainer.builder()
                .id(id)
                .user(owner)
                .fullName(owner.getFullName())
                .build();
    }

    private static NutritionTargetRequest request(int calories, int protein, int carbs, int fat) {
        NutritionTargetRequest req = new NutritionTargetRequest();
        req.setTargetCalories(calories);
        req.setProteinG(protein);
        req.setCarbsG(carbs);
        req.setFatG(fat);
        return req;
    }

    // ===============================================================
    // getNutritionTarget
    // ===============================================================
    @Test
    @DisplayName("NUT-01 getNutritionTarget_none_404: user chưa có mục tiêu → 404")
    void getNutritionTarget_none_404() {
        when(nutritionTargetRepository.findByUserId(5L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> nutritionTargetService.getNutritionTarget(5L, 5L, "ROLE_CLIENT"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND))
                .hasMessageContaining("Chưa có mục tiêu dinh dưỡng cho user id: 5");
    }

    @Test
    @DisplayName("NUT-02 getNutritionTarget_otherClient_403: Client A xem của B → AccessDeniedException")
    void getNutritionTarget_otherClient_403() {
        // currentUserId = 1 (client A), targetUserId = 2 (client B)
        assertThatThrownBy(() -> nutritionTargetService.getNutritionTarget(2L, 1L, "ROLE_CLIENT"))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Không có quyền xem mục tiêu dinh dưỡng của user id: 2");

        verify(nutritionTargetRepository, org.mockito.Mockito.never()).findByUserId(any());
    }

    // ===============================================================
    // upsertNutritionTarget
    // ===============================================================
    @Test
    @DisplayName("NUT-03 upsert_trainerNotManagingClient_403: HLV cập nhật học viên không phụ trách → 403")
    void upsert_trainerNotManagingClient_403() {
        User trainerUser = user(10L, "ROLE_TRAINER", "HLV A");
        User client = user(2L, "ROLE_CLIENT", "Học viên B");

        when(userRepository.findByLoginId("hlv@fit.vn")).thenReturn(Optional.of(trainerUser));
        when(userRepository.findById(2L)).thenReturn(Optional.of(client));
        when(trainerRepository.findByUser_Id(10L)).thenReturn(Optional.of(trainer(5L, trainerUser)));
        when(trainerRelationshipService.isManagedClient(5L, 2L)).thenReturn(false);

        assertThatThrownBy(() -> nutritionTargetService
                .upsertNutritionTarget(2L, "hlv@fit.vn", request(1800, 120, 200, 50)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("Học viên này không thuộc danh sách bạn phụ trách");

        verify(nutritionTargetRepository, org.mockito.Mockito.never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("NUT-04 upsert_trainerWithoutProfile_rejected: TRAINER chưa có hồ sơ → 403")
    void upsert_trainerWithoutProfile_rejected() {
        User trainerUser = user(10L, "ROLE_TRAINER", "HLV A");
        User client = user(2L, "ROLE_CLIENT", "Học viên B");

        when(userRepository.findByLoginId("hlv@fit.vn")).thenReturn(Optional.of(trainerUser));
        when(userRepository.findById(2L)).thenReturn(Optional.of(client));
        when(trainerRepository.findByUser_Id(10L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> nutritionTargetService
                .upsertNutritionTarget(2L, "hlv@fit.vn", request(1800, 120, 200, 50)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("Tài khoản HLV chưa có hồ sơ huấn luyện viên");

        verify(nutritionTargetRepository, org.mockito.Mockito.never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("NUT-05 upsert_new_created_existing_updated: lần 1 tạo, lần 2 sửa → 1 bản ghi, giá trị mới")
    void upsert_new_created_existing_updated() {
        User owner = user(1L, "ROLE_CLIENT", "Nguyen Van A");

        // Giả lập "DB" bằng 1 ô nhớ duy nhất → chứng minh chỉ có 1 bản ghi được tái sử dụng.
        NutritionTarget[] store = new NutritionTarget[1];

        when(userRepository.findByLoginId("a@fit.vn")).thenReturn(Optional.of(owner));
        when(userRepository.findById(1L)).thenReturn(Optional.of(owner));
        when(nutritionTargetRepository.findByUserId(1L))
                .thenAnswer(inv -> Optional.ofNullable(store[0]));
        when(nutritionTargetRepository.saveAndFlush(any(NutritionTarget.class)))
                .thenAnswer(inv -> {
                    store[0] = inv.getArgument(0);
                    return store[0];
                });

        NutritionTargetResponse first = nutritionTargetService
                .upsertNutritionTarget(1L, "a@fit.vn", request(1800, 120, 200, 50));
        NutritionTargetResponse second = nutritionTargetService
                .upsertNutritionTarget(1L, "a@fit.vn", request(2000, 150, 220, 60));

        assertThat(first.getTargetCalories()).isEqualTo(1800);
        assertThat(second.getTargetCalories()).isEqualTo(2000);
        assertThat(second.getProteinG()).isEqualTo(150);
        assertThat(second.getCarbsG()).isEqualTo(220);
        assertThat(second.getFatG()).isEqualTo(60);
        assertThat(second.getSource()).isEqualTo("SELF");
        assertThat(second.getSetByTrainerId()).isNull();

        ArgumentCaptor<NutritionTarget> captor = ArgumentCaptor.forClass(NutritionTarget.class);
        verify(nutritionTargetRepository, times(2)).saveAndFlush(captor.capture());
        assertThat(captor.getAllValues()).hasSize(2);
        assertThat(captor.getAllValues().get(0)).isSameAs(captor.getAllValues().get(1));
        verify(nutritionTargetRepository, times(2)).findByUserId(1L);
    }

    @Test
    @DisplayName("NUT-06 upsert_invalidValues_400: calories âm, protein âm → vi phạm validation (400)")
    void upsert_invalidValues_400() {
        // Service không tự validate: ràng buộc 400 nằm ở Bean Validation trên DTO (controller @Valid).
        NutritionTargetRequest req = request(-100, -5, 0, 10);
        req.setAge(25);

        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            Set<ConstraintViolation<NutritionTargetRequest>> violations = validator.validate(req);

            assertThat(violations)
                    .extracting(v -> v.getPropertyPath().toString())
                    .contains("targetCalories", "proteinG");
            assertThat(violations)
                    .extracting(v -> v.getMessage())
                    .contains("Calo mục tiêu phải từ 500 kcal trở lên",
                            "Protein không được âm");
        }
    }
}
