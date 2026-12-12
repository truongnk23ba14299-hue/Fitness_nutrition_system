package com.fitness.service.nutrition;

import com.fitness.dto.nutrition.DiaryEntryRequest;
import com.fitness.dto.nutrition.DiaryEntryResponse;
import com.fitness.model.DiaryEntry;
import com.fitness.model.User;
import com.fitness.repository.DiaryEntryRepository;
import com.fitness.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class DiaryService {

    private static final Pattern TIME_PATTERN = Pattern.compile("^([01]\\d|2[0-3]):[0-5]\\d$"); // HH:mm
    private static final int MAX_CALORIES = 10_000;

    private final DiaryEntryRepository diaryEntryRepository;
    private final UserRepository userRepository;

    // GET /api/diary?date=yyyy-MM-dd (mặc định hôm nay)
    @Transactional(readOnly = true)
    public List<DiaryEntryResponse> getDiaryByDate(String email, LocalDate date) {
        User user = getUser(email);
        LocalDate targetDate = date != null ? date : LocalDate.now();

        return diaryEntryRepository
                .findByUser_IdAndEntryDateOrderByLoggedTimeAscIdAsc(user.getId(), targetDate)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // POST /api/diary
    @Transactional
    public DiaryEntryResponse createDiaryEntry(String email, DiaryEntryRequest request) {
        User user = getUser(email);
        String entryType = request.getEntryType().trim().toUpperCase(Locale.ROOT);

        if (!entryType.equals("MEAL") && !entryType.equals("WORKOUT")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Loại nhật ký chỉ được là MEAL hoặc WORKOUT");
        }

        String title = request.getTitle().trim();
        if (title.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tiêu đề tối đa 200 ký tự");
        }
        if (request.getCalories() > MAX_CALORIES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lượng calo tối đa " + MAX_CALORIES + " kcal cho một mục");
        }

        LocalDate entryDate = request.getEntryDate() != null ? request.getEntryDate() : LocalDate.now();
        if (entryDate.isAfter(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể ghi nhật ký cho ngày trong tương lai");
        }

        String loggedTime = request.getLoggedTime() == null || request.getLoggedTime().isBlank()
                ? LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm"))
                : request.getLoggedTime().trim();
        if (!TIME_PATTERN.matcher(loggedTime).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giờ ghi nhận phải có dạng HH:mm");
        }

        DiaryEntry entry = DiaryEntry.builder()
                .user(user)
                .entryDate(entryDate)
                .entryType(entryType)
                .title(title)
                .calories(request.getCalories())
                .loggedTime(loggedTime)
                .build();

        return toResponse(diaryEntryRepository.save(entry));
    }

    // DELETE /api/diary/{id} — chỉ xóa được nhật ký của chính mình
    @Transactional
    public void deleteDiaryEntry(String email, Long id) {
        User user = getUser(email);

        DiaryEntry entry = diaryEntryRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy nhật ký với id = " + id));

        if (!entry.getUser().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa nhật ký này");
        }

        diaryEntryRepository.delete(entry);
    }

    private User getUser(String email) {
        return userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Không xác định được người dùng"));
    }

    private DiaryEntryResponse toResponse(DiaryEntry entry) {
        return DiaryEntryResponse.builder()
                .id(entry.getId())
                .entryDate(entry.getEntryDate())
                .entryType(entry.getEntryType())
                .title(entry.getTitle())
                .calories(entry.getCalories())
                .loggedTime(entry.getLoggedTime())
                .createdAt(entry.getCreatedAt())
                .build();
    }
}
