package com.fitness.service.nutrition;

import com.fitness.dto.nutrition.DiaryEntryRequest;
import com.fitness.dto.nutrition.DiaryEntryResponse;
import com.fitness.model.DiaryEntry;
import com.fitness.model.User;
import com.fitness.repository.DiaryEntryRepository;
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

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DiaryServiceTest {

    private static final Validator VALIDATOR = Validation.buildDefaultValidatorFactory().getValidator();

    private static final String EMAIL = "hocvien@fit.vn";

    @Mock private DiaryEntryRepository diaryEntryRepository;
    @Mock private UserRepository userRepository;

    @InjectMocks
    private DiaryService diaryService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static User user(Long id) {
        return User.builder()
                .id(id)
                .fullName("Hoc Vien")
                .email(EMAIL)
                .username("hocvien" + id)
                .role("ROLE_CLIENT")
                .status("ACTIVE")
                .build();
    }

    private static DiaryEntryRequest request(LocalDate date, Integer calories) {
        DiaryEntryRequest req = new DiaryEntryRequest();
        req.setEntryDate(date);
        req.setEntryType(" meal ");
        req.setTitle("  Chicken breast 200g  ");
        req.setCalories(calories);
        req.setLoggedTime("08:30");
        return req;
    }

    private static DiaryEntry entry(Long id, User owner, String title, int calories, String time) {
        return DiaryEntry.builder()
                .id(id)
                .user(owner)
                .entryDate(LocalDate.of(2026, 12, 1))
                .entryType("MEAL")
                .title(title)
                .calories(calories)
                .loggedTime(time)
                .createdAt(LocalDateTime.of(2026, 12, 1, 8, 30))
                .build();
    }

    // ===============================================================
    // createDiaryEntry
    // ===============================================================
    @Test
    @DisplayName("DIA-01 createDiaryEntry_valid_saved")
    void createDiaryEntry_valid_saved() {
        User owner = user(1L);
        when(userRepository.findByLoginId(EMAIL)).thenReturn(Optional.of(owner));
        when(diaryEntryRepository.save(any(DiaryEntry.class))).thenAnswer(inv -> {
            DiaryEntry e = inv.getArgument(0);
            e.setId(100L);
            e.setCreatedAt(LocalDateTime.of(2026, 12, 1, 8, 31));
            return e;
        });

        DiaryEntryResponse res = diaryService.createDiaryEntry(
                EMAIL, request(LocalDate.of(2026, 12, 1), 330));

        ArgumentCaptor<DiaryEntry> captor = ArgumentCaptor.forClass(DiaryEntry.class);
        verify(diaryEntryRepository).save(captor.capture());
        DiaryEntry saved = captor.getValue();

        // assigned to the correct owner + correct entry date
        assertThat(saved.getUser().getId()).isEqualTo(1L);
        assertThat(saved.getEntryDate()).isEqualTo(LocalDate.of(2026, 12, 1));
        // entryType is normalized, title is trimmed
        assertThat(saved.getEntryType()).isEqualTo("MEAL");
        assertThat(saved.getTitle()).isEqualTo("Chicken breast 200g");
        // calories kept as entered by the user (service does not recalculate)
        assertThat(saved.getCalories()).isEqualTo(330);
        assertThat(saved.getLoggedTime()).isEqualTo("08:30");

        assertThat(res.getId()).isEqualTo(100L);
        assertThat(res.getEntryType()).isEqualTo("MEAL");
        assertThat(res.getTitle()).isEqualTo("Chicken breast 200g");
        assertThat(res.getCalories()).isEqualTo(330);
        assertThat(res.getEntryDate()).isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(res.getLoggedTime()).isEqualTo("08:30");
        assertThat(res.getCreatedAt()).isNotNull();
    }

    // ===============================================================
    // getDiaryByDate
    // ===============================================================
    @Test
    @DisplayName("DIA-02 getDiaryByDate_sumsCalories")
    void getDiaryByDate_sumsCalories() {
        User owner = user(1L);
        LocalDate date = LocalDate.of(2026, 12, 1);
        List<DiaryEntry> entries = List.of(
                entry(1L, owner, "Breakfast: chicken pho", 300, "07:00"),
                entry(2L, owner, "Lunch: chicken rice", 450, "11:30"),
                entry(3L, owner, "Dinner: salad", 150, "19:00"));

        when(userRepository.findByLoginId(EMAIL)).thenReturn(Optional.of(owner));
        when(diaryEntryRepository.findByUser_IdAndEntryDateOrderByLoggedTimeAscIdAsc(1L, date))
                .thenReturn(entries);

        List<DiaryEntryResponse> res = diaryService.getDiaryByDate(EMAIL, date);

        assertThat(res).hasSize(3);
        assertThat(res).extracting(DiaryEntryResponse::getTitle)
                .containsExactly("Breakfast: chicken pho", "Lunch: chicken rice", "Dinner: salad");
        // service returns the raw list; daily calorie total is computed by the aggregation layer
        int totalCalories = res.stream().mapToInt(DiaryEntryResponse::getCalories).sum();
        assertThat(totalCalories).isEqualTo(900);
        assertThat(res).allSatisfy(r -> assertThat(r.getEntryDate()).isEqualTo(date));
    }

    // ===============================================================
    // deleteDiaryEntry
    // ===============================================================
    @Test
    @DisplayName("DIA-03 deleteDiaryEntry_otherUser_403or404")
    void deleteDiaryEntry_otherUser_403or404() {
        User currentUser = user(1L);
        User otherUser = user(2L);
        DiaryEntry otherEntry = entry(55L, otherUser, "Another user's entry", 500, "12:00");

        when(userRepository.findByLoginId(EMAIL)).thenReturn(Optional.of(currentUser));
        when(diaryEntryRepository.findById(55L)).thenReturn(Optional.of(otherEntry));

        assertThatThrownBy(() -> diaryService.deleteDiaryEntry(EMAIL, 55L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("You do not have permission to delete this diary entry");

        verify(diaryEntryRepository, never()).delete(any(DiaryEntry.class));
        verify(diaryEntryRepository, never()).deleteById(anyLong());
    }

    // ===============================================================
    // createDiaryEntry - invalid data
    // ===============================================================
    @Test
    @DisplayName("DIA-04 createDiaryEntry_invalidQuantity_400")
    void createDiaryEntry_invalidQuantity_400() {
        // There is no "quantity" field in DiaryEntryRequest: the negative-value equivalent is calories < 0.
        // The @Min(0) constraint lives on the DTO -> validated at the controller layer (400), not in the service.
        DiaryEntryRequest negative = request(LocalDate.of(2026, 12, 1), -1);
        Set<ConstraintViolation<DiaryEntryRequest>> violations = VALIDATOR.validate(negative);

        assertThat(violations)
                .anySatisfy(v -> assertThat(v.getMessage()).contains("Calories must be greater than or equal to 0"));
        assertThat(violations).extracting(v -> v.getPropertyPath().toString())
                .contains("calories");

        // The actual guard in the service is the calorie cap: > 10,000 kcal -> 400
        User owner = user(1L);
        when(userRepository.findByLoginId(EMAIL)).thenReturn(Optional.of(owner));

        assertThatThrownBy(() -> diaryService.createDiaryEntry(
                EMAIL, request(LocalDate.of(2026, 12, 1), 10_001)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Calories cannot exceed 10000 kcal per entry");

        verify(diaryEntryRepository, never()).save(any(DiaryEntry.class));
    }
}
