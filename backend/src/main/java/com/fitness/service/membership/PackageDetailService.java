package com.fitness.service.membership;

import com.fitness.dto.admin.AdminPackageResponse;
import com.fitness.dto.membership.PackageDeleteResponse;
import com.fitness.dto.membership.PackageDetailResponse;
import com.fitness.dto.membership.PackageStatisticsResponse;
import com.fitness.dto.membership.UpdatePackageRequest;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.WorkoutPackage;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.PackageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class PackageDetailService {

    private final PackageRepository repository;
    private final PackageEnrollmentRepository enrollmentRepository;

    public PackageDetailResponse getPackageDetailById(Long id) {
        return repository.findById(id)
                .map(PackageDetailResponse::fromEntity)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Workout package not found with ID: " + id
                ));
    }

    @Transactional
    public AdminPackageResponse updatePackage(Long id, UpdatePackageRequest request) {
        WorkoutPackage pkg = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Workout package not found with ID: " + id
                ));

        if (request.getTitle() == null || request.getTitle().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Package title cannot be empty");
        }
        if (request.getPrice() == null || request.getPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Package price must be greater than 0");
        }
        if (request.getDurationMonths() == null || request.getDurationMonths() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid package duration");
        }
        if (request.getDurationMonths() == 0 && (request.getDurationDays() == null || request.getDurationDays() <= 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Daily packages must have a duration greater than 0 days");
        }

        pkg.setTitle(request.getTitle().trim());
        pkg.setPrice(request.getPrice());
        pkg.setDurationMonths(request.getDurationMonths());
        pkg.setDurationDays(request.getDurationDays());
        if (request.getPtSessions() != null) pkg.setPtSessions(Math.max(0, request.getPtSessions()));
        if (request.getDescription() != null) pkg.setDescription(request.getDescription());
        if (request.getImageUrl() != null) pkg.setImageUrl(request.getImageUrl());
        if (request.getIsActive() != null) pkg.setIsActive(request.getIsActive());
        if (request.getBenefits() != null) pkg.setBenefits(request.getBenefits());
        if (request.getScheduleDetails() != null) pkg.setScheduleDetails(request.getScheduleDetails());
        if (request.getTrainerInfo() != null) pkg.setTrainerInfo(request.getTrainerInfo());

        return AdminPackageResponse.fromEntity(repository.save(pkg));
    }

    @Transactional
    public PackageDeleteResponse deletePackage(Long id) {
        WorkoutPackage pkg = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Workout package not found with ID: " + id
                ));

        long enrollmentCount = enrollmentRepository.countByWorkoutPackageId(id);
        if (enrollmentCount > 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot permanently delete a workout package with " + enrollmentCount
                            + " existing enrollments. Change its status to Inactive to hide it from sale."
            );
        }

        repository.delete(pkg);
        return new PackageDeleteResponse("Workout package permanently deleted successfully", id);
    }

    @Transactional(readOnly = true)
    public PackageStatisticsResponse getPackageStatistics(Long id) {
        WorkoutPackage pkg = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Workout package not found with ID: " + id
                ));

        long activeStudents = enrollmentRepository.countByWorkoutPackageIdAndStatus(id, EnrollmentStatus.ACTIVE);
        long totalEnrollments = enrollmentRepository.countByWorkoutPackageId(id);

        return new PackageStatisticsResponse(
                pkg.getId(),
                pkg.getTitle(),
                pkg.getIsActive(),
                activeStudents,
                totalEnrollments
        );
    }
}