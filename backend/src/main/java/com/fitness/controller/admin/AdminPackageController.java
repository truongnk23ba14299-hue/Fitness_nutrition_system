package com.fitness.controller.admin;

import com.fitness.dto.admin.AdminPackageResponse;
import com.fitness.dto.admin.CreatePackageRequest;
import com.fitness.model.WorkoutPackage;
import com.fitness.service.admin.AdminPackageService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/packages")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@CrossOrigin(origins = "*")
public class AdminPackageController {

    private final AdminPackageService adminPackageService;

    /**
     * Admin xem tất cả gói tập (gồm cả gói ẩn isActive=false)
     * GET /api/admin/packages
     */
    @GetMapping
    public ResponseEntity<List<AdminPackageResponse>> getAllPackages() {
        return ResponseEntity.ok(adminPackageService.getAllPackages());
    }

    /**
     * Admin thêm gói tập mới
     * POST /api/admin/packages
     */
    @PostMapping
    public ResponseEntity<AdminPackageResponse> createPackage(@Valid @RequestBody CreatePackageRequest request) {
        WorkoutPackage createdPackage = adminPackageService.createPackage(request);
        // Trả DTO thay vì Entity để không lộ cấu trúc JPA / quan hệ lazy ra JSON
        return ResponseEntity.status(HttpStatus.CREATED).body(AdminPackageResponse.fromEntity(createdPackage));
    }
}
