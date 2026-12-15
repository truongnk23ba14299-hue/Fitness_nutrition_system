package com.fitness.service.workout;

import com.fitness.dto.workout.BodyRecordRequest;
import com.fitness.dto.workout.BodyRecordResponse;
import com.fitness.model.BodyRecord;
import com.fitness.model.User;
import com.fitness.repository.BodyRecordRepository;
import com.fitness.repository.UserRepository;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProgressServiceTest {

    private static final Validator VALIDATOR = Validation.buildDefaultValidatorFactory().getValidator();

    private static final String EMAIL = "hocvien@fit.vn";

    @Mock private BodyRecordRepository bodyRecordRepository;
    @Mock private UserRepository userRepository;

    @InjectMocks
    private ProgressService progressService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static User user(Long id, Double heightCm) {
        return User.builder()
                .id(id)
                .fullName("Hoc Vien")
                .email(EMAIL)
                .username("hocvien" + id)
                .role("ROLE_CLIENT")
                .status("ACTIVE")
                .heightCm(heightCm)
                .build();
    }

    private static BodyRecord record(Long id, LocalDate date, String weight) {
        return BodyRecord.builder()
                .id(id)
                .recordDate(date)
                .weightKg(new BigDecimal(weight))
                .heightCm(new BigDecimal("175.0"))
                .bmi(new BigDecimal("22.9"))
                .createdAt(LocalDateTime.of(2026, 12, 1, 7, 0))
                .build();
    }

    // ===============================================================
    // createMyRecord
    // ===============================================================
    @Test
    @DisplayName("PRG-01 createMyRecord_valid_saved")
    void createMyRecord_valid_saved() {
        User owner = user(1L, 170.0);
        BodyRecordRequest req = new BodyRecordRequest(
                LocalDate.of(2026, 12, 1),
                new BigDecimal("70.0"),
                new BigDecimal("175.0"),
                new BigDecimal("18.5"),
                new BigDecimal("32.1"),
                "  morning measurement  ");

        when(userRepository.findByLoginId(EMAIL)).thenReturn(Optional.of(owner));
        when(bodyRecordRepository.save(any(BodyRecord.class))).thenAnswer(inv -> {
            BodyRecord r = inv.getArgument(0);
            r.setId(10L);
            r.setCreatedAt(LocalDateTime.of(2026, 12, 1, 7, 0));
            return r;
        });

        BodyRecordResponse res = progressService.createMyRecord(EMAIL, req);

        ArgumentCaptor<BodyRecord> captor = ArgumentCaptor.forClass(BodyRecord.class);
        verify(bodyRecordRepository).save(captor.capture());
        BodyRecord saved = captor.getValue();

        assertThat(saved.getUser().getId()).isEqualTo(1L);
        assertThat(saved.getRecordDate()).isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(saved.getWeightKg()).isEqualByComparingTo("70.0");
        // height entered for this measurement takes precedence over profile height (170)
        assertThat(saved.getHeightCm()).isEqualByComparingTo("175.0");
        assertThat(saved.getBodyFatPct()).isEqualByComparingTo("18.5");
        assertThat(saved.getMuscleKg()).isEqualByComparingTo("32.1");
        // BMI = 70 / (1.75^2) = 22.857... -> rounded to 1 decimal = 22.9
        assertThat(saved.getBmi()).isEqualByComparingTo("22.9");
        assertThat(saved.getNote()).isEqualTo("morning measurement");

        assertThat(res.id()).isEqualTo(10L);
        assertThat(res.recordDate()).isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(res.weightKg()).isEqualByComparingTo("70.0");
        assertThat(res.heightCm()).isEqualByComparingTo("175.0");
        assertThat(res.bmi()).isEqualByComparingTo("22.9");
        assertThat(res.note()).isEqualTo("morning measurement");
        assertThat(res.createdAt()).isNotNull();
    }

    @Test
    @DisplayName("PRG-02 createMyRecord_invalidWeight_400")
    void createMyRecord_invalidWeight_400() {
        // There is no weight guard in ProgressService; the @DecimalMin constraint lives on BodyRecordRequest
        // and is validated at the controller layer -> 400. Verify that this constraint produces the error.
        BodyRecordRequest tooLight = new BodyRecordRequest(
                LocalDate.of(2026, 12, 1),
                new BigDecimal("0.5"),
                new BigDecimal("175.0"),
                null, null, null);

        Set<ConstraintViolation<BodyRecordRequest>> violations = VALIDATOR.validate(tooLight);

        assertThat(violations)
                .anySatisfy(v -> assertThat(v.getMessage()).contains("Weight must be greater than 1 kg"));
        assertThat(violations).extracting(v -> v.getPropertyPath().toString())
                .contains("weightKg");

        // The service itself does NOT block it: if validation is bypassed, the record is still saved.
        User owner = user(1L, 170.0);
        when(userRepository.findByLoginId(EMAIL)).thenReturn(Optional.of(owner));
        when(bodyRecordRepository.save(any(BodyRecord.class))).thenAnswer(inv -> inv.getArgument(0));

        BodyRecordResponse res = progressService.createMyRecord(EMAIL, tooLight);

        assertThat(res.weightKg()).isEqualByComparingTo("0.5");
        verify(bodyRecordRepository).save(any(BodyRecord.class));
    }

    // ===============================================================
    // deleteMyRecord
    // ===============================================================
    @Test
    @DisplayName("PRG-03 deleteMyRecord_otherUser_rejected")
    void deleteMyRecord_otherUser_rejected() {
        User currentUser = user(1L, 170.0);
        when(userRepository.findByLoginId(EMAIL)).thenReturn(Optional.of(currentUser));
        // query is scoped by user_id -> another user's record is not found
        when(bodyRecordRepository.findByIdAndUser_Id(99L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> progressService.deleteMyRecord(99L, EMAIL))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND))
                .hasMessageContaining("InBody record not found or you do not have permission to delete it!");

        verify(bodyRecordRepository, never()).delete(any(BodyRecord.class));
        verify(bodyRecordRepository, never()).deleteById(any(Long.class));
    }

    // ===============================================================
    // getMyRecords
    // ===============================================================
    @Test
    @DisplayName("PRG-04 getMyRecords_sortedByDate")
    void getMyRecords_sortedByDate() {
        User owner = user(1L, 170.0);
        // repository sorts by recordDate desc, id desc; service preserves the order
        List<BodyRecord> records = List.of(
                record(3L, LocalDate.of(2026, 12, 3), "70.5"),
                record(2L, LocalDate.of(2026, 12, 2), "71.0"),
                record(1L, LocalDate.of(2026, 12, 1), "72.0"));

        when(userRepository.findByLoginId(EMAIL)).thenReturn(Optional.of(owner));
        when(bodyRecordRepository.findByUser_IdOrderByRecordDateDescIdDesc(1L)).thenReturn(records);

        List<BodyRecordResponse> res = progressService.getMyRecords(EMAIL);

        assertThat(res).hasSize(3);
        assertThat(res).extracting(BodyRecordResponse::id).containsExactly(3L, 2L, 1L);
        assertThat(res).extracting(BodyRecordResponse::recordDate)
                .containsExactly(
                        LocalDate.of(2026, 12, 3),
                        LocalDate.of(2026, 12, 2),
                        LocalDate.of(2026, 12, 1));
        verify(bodyRecordRepository).findByUser_IdOrderByRecordDateDescIdDesc(1L);
    }
}
