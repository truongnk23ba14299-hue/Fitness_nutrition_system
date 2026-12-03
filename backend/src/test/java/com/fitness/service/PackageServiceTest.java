package com.fitness.service;

import com.fitness.dto.PackageResponse;
import com.fitness.model.WorkoutPackage;
import com.fitness.repository.PackageRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PackageServiceTest {

    @Mock private PackageRepository packageRepository;
    @InjectMocks private PackageService packageService;

    @Test
    @DisplayName("PKG-01: getAllActivePackages_excludesInactive")
    void getAllActivePackages_excludesInactive() {
        WorkoutPackage p1 = new WorkoutPackage();
        p1.setId(1L); p1.setTitle("Gói 1 Tháng"); p1.setPrice(new BigDecimal("500000")); p1.setIsActive(true);
        WorkoutPackage p2 = new WorkoutPackage();
        p2.setId(2L); p2.setTitle("Gói 3 Tháng"); p2.setPrice(new BigDecimal("1200000")); p2.setIsActive(true);

        when(packageRepository.findByIsActiveTrue()).thenReturn(List.of(p1, p2));

        List<PackageResponse> res = packageService.getAllActivePackages();

        assertThat(res).hasSize(2);
        assertThat(res).extracting(PackageResponse::getTitle).containsExactly("Gói 1 Tháng", "Gói 3 Tháng");
    }
}