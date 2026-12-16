package com.fitness.controller.membership;

import com.fitness.dto.membership.EnrollmentRequest;
import com.fitness.dto.membership.EnrollmentResponse;
import com.fitness.service.membership.PackageEnrollmentService;
import com.fitness.service.util.IdempotencyKeys;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/package-enrollments")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class PackageEnrollmentController {

    private final PackageEnrollmentService packageEnrollmentService;

    @PostMapping
    public ResponseEntity<EnrollmentResponse> enroll(
            Authentication authentication,
            @Valid @RequestBody EnrollmentRequest request,
            @RequestHeader(value = IdempotencyKeys.HEADER, required = false) String rawKey
    ) {
        // authentication.getName() tự động trả về email của người dùng từ Token JWT
        String email = authentication.getName();
        String key = IdempotencyKeys.normalize(rawKey);
        try {
            EnrollmentResponse response = packageEnrollmentService.enrollPackage(email, request, key);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            // Request trùng key đến đồng thời: trả lại đăng ký của request trước
            return packageEnrollmentService.findByIdempotencyKey(email, key)
                    .map(ResponseEntity::ok)
                    .orElseThrow(() -> e);
        }
    }
    // GET /api/package-enrollments/my-enrollments
    @GetMapping("/my-enrollments")
    public ResponseEntity<List<EnrollmentResponse>> getMyEnrollments(Authentication authentication) 
    {
            String email = authentication.getName();
            return ResponseEntity.ok(packageEnrollmentService.getMyEnrollments(email));
    }
}   