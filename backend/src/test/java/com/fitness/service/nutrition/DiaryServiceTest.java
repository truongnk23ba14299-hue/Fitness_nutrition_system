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
        req.setTitle("  Ức gà 200g  ");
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

        // gắn đúng chủ sở hữu + đúng ngày ghi nhận
        assertThat(saved.getUser().getId()).isEqualTo(1L);
        assertThat(saved.getEntryDate()).isEqualTo(LocalDate.of(2026, 12, 1));
        // entryType được chuẩn hoá, title được trim
        assertThat(saved.getEntryType()).isEqualTo("MEAL");
        assertThat(saved.getTitle()).isEqualTo("Ức gà 200g");
        // calo giữ nguyên theo khẩu phần người dùng nhập (service không quy đổi lại)
        assertThat(saved.getCalories()).isEqualTo(330);
        assertThat(saved.getLoggedTime()).isEqualTo("08:30");

        assertThat(res.getId()).isEqualTo(100L);
        assertThat(res.getEntryType()).isEqualTo("MEAL");
        assertThat(res.getTitle()).isEqualTo("Ức gà 200g");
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
                entry(1L, owner, "Sáng: phở gà", 300, "07:00"),
                entry(2L, owner, "Trưa: cơm gà", 450, "11:30"),
                entry(3L, owner, "Tối: salad", 150, "19:00"));

        when(userRepository.findByLoginId(EMAIL)).thenReturn(Optional.of(owner));
        when(diaryEntryRepository.findByUser_IdAndEntryDateOrderByLoggedTimeAscIdAsc(1L, date))
                .thenReturn(entries);

        List<DiaryEntryResponse> res = diaryService.getDiaryByDate(EMAIL, date);

        assertThat(res).hasSize(3);
        assertThat(res).extracting(DiaryEntryResponse::getTitle)
                .containsExactly("Sáng: phở gà", "Trưa: cơm gà", "Tối: salad");
        // service trả list thô; tổng calo trong ngày do tầng tổng hợp tính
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
        DiaryEntry otherEntry = entry(55L, otherUser, "Nhật ký người khác", 500, "12:00");

        when(userRepository.findByLoginId(EMAIL)).thenReturn(Optional.of(currentUser));
        when(diaryEntryRepository.findById(55L)).thenReturn(Optional.of(otherEntry));

        assertThatThrownBy(() -> diaryService.deleteDiaryEntry(EMAIL, 55L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("Bạn không có quyền xóa nhật ký này");

        verify(diaryEntryRepository, never()).delete(any(DiaryEntry.class));
        verify(diaryEntryRepository, never()).deleteById(anyLong());
    }

    // ===============================================================
    // createDiaryEntry - dữ liệu không hợp lệ
    // ===============================================================
    @Test
    @DisplayName("DIA-04 createDiaryEntry_invalidQuantity_400")
    void createDiaryEntry_invalidQuantity_400() {
        // Không có trường "quantity" trong DiaryEntryRequest: giá trị âm tương ứng là calories < 0.
        // Ràng buộc @Min(0) nằm trên DTO -> được kiểm tra ở tầng controller (400), không ở service.
        DiaryEntryRequest negative = request(LocalDate.of(2026, 12, 1), -1);
        Set<ConstraintViolation<DiaryEntryRequest>> violations = VALIDATOR.validate(negative);

        assertThat(violations)
                .anySatisfy(v -> assertThat(v.getMessage()).contains("Calo phải lớn hơn hoặc bằng 0"));
        assertThat(violations).extracting(v -> v.getPropertyPath().toString())
                .contains("calories");

        // Guard thực sự nằm trong service là ngưỡng trần calo: > 10.000 kcal -> 400
        User owner = user(1L);
        when(userRepository.findByLoginId(EMAIL)).thenReturn(Optional.of(owner));

        assertThatThrownBy(() -> diaryService.createDiaryEntry(
                EMAIL, request(LocalDate.of(2026, 12, 1), 10_001)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Lượng calo tối đa 10000 kcal cho một mục");

        verify(diaryEntryRepository, never()).save(any(DiaryEntry.class));
    }
}
