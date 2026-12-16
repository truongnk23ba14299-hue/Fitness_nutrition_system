package com.fitness.controller.membership;

import com.fitness.dto.admin.AdminPackageResponse;
import com.fitness.dto.membership.PackageDeleteResponse;
import com.fitness.dto.membership.PackageDetailResponse;
import com.fitness.dto.membership.PackageResponse;
import com.fitness.dto.membership.PackageStatisticsResponse;
import com.fitness.dto.membership.UpdatePackageRequest;
import com.fitness.service.membership.PackageDetailService;
import com.fitness.service.membership.PackageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class PackageController {

    private final PackageService packageService;
    private final PackageDetailService packageDetailService;

    @GetMapping("/api/packages")
    public ResponseEntity<List<PackageResponse>> getAllPackages() {
        return ResponseEntity.ok(packageService.getAllActivePackages());
    }

    @GetMapping("/api/packages/{id}")
    public ResponseEntity<PackageDetailResponse> getPackageDetail(@PathVariable Long id) {
        return ResponseEntity.ok(packageDetailService.getPackageDetailById(id));
    }

    @GetMapping("/api/packages/{id}/statistics")
    public ResponseEntity<PackageStatisticsResponse> getPackageStatistics(@PathVariable Long id) {
        return ResponseEntity.ok(packageDetailService.getPackageStatistics(id));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/api/admin/packages/{id}")
    public ResponseEntity<AdminPackageResponse> updatePackage(
            @PathVariable Long id,
            @RequestBody UpdatePackageRequest request) {
        return ResponseEntity.ok(packageDetailService.updatePackage(id, request));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/api/admin/packages/{id}")
    public ResponseEntity<PackageDeleteResponse> deletePackage(@PathVariable Long id) {
        return ResponseEntity.ok(packageDetailService.deletePackage(id));
    }
}