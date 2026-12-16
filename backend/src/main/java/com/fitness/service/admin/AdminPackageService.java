package com.fitness.service.admin;

import com.fitness.dto.admin.AdminPackageResponse;
import com.fitness.dto.admin.CreatePackageRequest;
import com.fitness.model.WorkoutPackage;
import com.fitness.repository.PackageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminPackageService {

    private final PackageRepository packageRepository;

    /**
     * Admin xem tất cả gói tập trong hệ thống (gồm cả gói đang mở và gói đã ẩn isActive=false)
     */
    @Transactional(readOnly = true)
    public List<AdminPackageResponse> getAllPackages() {
        return packageRepository.findAll(Sort.by(Sort.Direction.ASC, "id"))
                .stream()
                .map(AdminPackageResponse::fromEntity)
                .toList();
    }

    @Transactional
    public WorkoutPackage createPackage(CreatePackageRequest request) {
        WorkoutPackage workoutPackage = new WorkoutPackage();
        workoutPackage.setTitle(request.getTitle().trim());
        workoutPackage.setDescription(request.getDescription());
        workoutPackage.setPrice(request.getPrice());
        workoutPackage.setDurationMonths(request.getDurationMonths() != null ? request.getDurationMonths() : 0);
        workoutPackage.setDurationDays(request.getDurationDays());
        workoutPackage.setPtSessions(request.getPtSessions() != null ? Math.max(0, request.getPtSessions()) : 0);
        workoutPackage.setImageUrl(request.getImageUrl());
        workoutPackage.setBenefits(request.getBenefits());
        workoutPackage.setScheduleDetails(request.getScheduleDetails());
        workoutPackage.setTrainerInfo(request.getTrainerInfo());

        // Mặc định là true (đang mở) nếu Admin không truyền lên
        workoutPackage.setIsActive(request.getIsActive() != null ? request.getIsActive() : true);

        return packageRepository.save(workoutPackage);
    }
}
