package com.fitness.service.membership;

import com.fitness.dto.membership.PackageResponse;
import com.fitness.model.WorkoutPackage;
import com.fitness.repository.PackageRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class PackageService {

    @Autowired
    private PackageRepository packageRepository;

    public List<PackageResponse> getAllActivePackages() {
        List<WorkoutPackage> packages = packageRepository.findByIsActiveTrue();

        return packages.stream().map(pkg -> PackageResponse.builder()
                .id(pkg.getId())
                .title(pkg.getTitle())
                .price(pkg.getPrice())
                .durationMonths(pkg.getDurationMonths())
                .durationDays(pkg.getDurationDays())
                .ptSessions(pkg.getPtSessions())
                .description(pkg.getDescription())
                .imageUrl(pkg.getImageUrl())
                .benefits(pkg.getBenefits())
                .scheduleDetails(pkg.getScheduleDetails())
                .trainerInfo(pkg.getTrainerInfo())
                .build()).collect(Collectors.toList());
    }
}
