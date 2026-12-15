package com.fitness.service.workout;

import com.fitness.dto.workout.BodyRecordRequest;
import com.fitness.dto.workout.BodyRecordResponse;
import com.fitness.model.BodyRecord;
import com.fitness.model.User;
import com.fitness.repository.BodyRecordRepository;
import com.fitness.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ProgressService {

    private final BodyRecordRepository bodyRecordRepository;
    private final UserRepository userRepository;

    // 1. GET /api/progress/my-records: Get the current client's InBody record history
    @Transactional(readOnly = true)
    public List<BodyRecordResponse> getMyRecords(String email) {
        User user = getUserByEmail(email);
        return bodyRecordRepository.findByUser_IdOrderByRecordDateDescIdDesc(user.getId())
                .stream()
                .map(BodyRecordResponse::fromEntity)
                .toList();
    }

    // 2. POST /api/progress/my-records: Client logs a new body metrics record
    @Transactional
    public BodyRecordResponse createMyRecord(String email, BodyRecordRequest request) {
        User user = getUserByEmail(email);

        // Prefer the height entered for this measurement; otherwise fall back to the profile height
        BigDecimal heightCm = request.heightCm() != null
                ? request.heightCm()
                : (user.getHeightCm() != null ? BigDecimal.valueOf(user.getHeightCm()) : null);

        BodyRecord record = BodyRecord.builder()
                .user(user)
                .recordDate(request.recordDate())
                .weightKg(request.weightKg())
                .heightCm(heightCm)
                .bodyFatPct(request.bodyFatPct())
                .muscleKg(request.muscleKg())
                .bmi(calculateBmi(request.weightKg(), heightCm))
                .note(request.note() != null && !request.note().isBlank() ? request.note().trim() : null)
                .build();

        BodyRecord saved = bodyRecordRepository.save(record);
        return BodyRecordResponse.fromEntity(saved);
    }

    // 3. DELETE /api/progress/my-records/{id}: Delete an InBody record entered by mistake
    @Transactional
    public void deleteMyRecord(Long id, String email) {
        User user = getUserByEmail(email);
        BodyRecord record = bodyRecordRepository.findByIdAndUser_Id(id, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "InBody record not found or you do not have permission to delete it!"));

        bodyRecordRepository.delete(record);
    }

    // Helper: Compute BMI from weight (kg) and height (cm), rounded to 1 decimal place
    private BigDecimal calculateBmi(BigDecimal weightKg, BigDecimal heightCm) {
        if (heightCm == null || heightCm.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        BigDecimal heightM = heightCm.divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_UP);
        return weightKg.divide(heightM.multiply(heightM), 1, RoundingMode.HALF_UP);
    }

    // Helper: Find User by email from the JWT
    private User getUserByEmail(String email) {
        return userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User account not found!"));
    }
}
