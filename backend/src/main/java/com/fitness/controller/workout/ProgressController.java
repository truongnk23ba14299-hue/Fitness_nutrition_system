package com.fitness.controller.workout;

import com.fitness.dto.workout.BodyRecordRequest;
import com.fitness.dto.workout.BodyRecordResponse;
import com.fitness.service.workout.ProgressService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/progress")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class ProgressController {

    private final ProgressService progressService;

    /**
     * API Endpoint: GET /api/progress/my-records
     * Client views their InBody record history (used for progress charts)
     */
    @GetMapping("/my-records")
    public ResponseEntity<List<BodyRecordResponse>> getMyRecords(Authentication authentication) {
        String email = authentication.getName();
        return ResponseEntity.ok(progressService.getMyRecords(email));
    }

    /**
     * API Endpoint: POST /api/progress/my-records
     * Client logs new body metrics (weight, body fat, muscle)
     */
    @PostMapping("/my-records")
    public ResponseEntity<BodyRecordResponse> createMyRecord(
            Authentication authentication,
            @Valid @RequestBody BodyRecordRequest request
    ) {
        String email = authentication.getName();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(progressService.createMyRecord(email, request));
    }

    /**
     * API Endpoint: DELETE /api/progress/my-records/{id}
     * Client deletes an InBody record entered by mistake
     */
    @DeleteMapping("/my-records/{id}")
    public ResponseEntity<Map<String, String>> deleteMyRecord(
            @PathVariable Long id,
            Authentication authentication
    ) {
        String email = authentication.getName();
        progressService.deleteMyRecord(id, email);
        return ResponseEntity.ok(Map.of("message", "InBody record deleted successfully"));
    }
}
