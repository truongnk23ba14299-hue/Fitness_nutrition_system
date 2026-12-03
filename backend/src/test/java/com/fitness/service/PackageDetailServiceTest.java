package com.fitness.service;

import com.fitness.dto.AdminPackageResponse;
import com.fitness.dto.PackageDeleteResponse;
import com.fitness.dto.PackageStatisticsResponse;
import com.fitness.dto.UpdatePackageRequest;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.WorkoutPackage;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.PackageRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PackageDetailServiceTest {

    @Mock private PackageRepository repository;
    @Mock private PackageEnrollmentRepository enrollmentRepository;

    @InjectMocks
    private PackageDetailService packageDetailService;

    private WorkoutPackage pkg;

    @BeforeEach
    void setUp() {
        pkg = new WorkoutPackage();
        pkg.setId(2L);
        pkg.setTitle("Gói 1 Tháng");
        pkg.setPrice(new BigDecimal("500000"));
        pkg.setDurationMonths(1);
        pkg.setIsActive(true);
    }

    @Test
    @DisplayName("PKG-02: deletePackage_hasEnrollments_rejected (soft delete isActive=false)")
    void deletePackage_hasEnrollments_rejected() {
        when(repository.findById(2L)).thenReturn(Optional.of(pkg));
        when(repository.save(any(WorkoutPackage.class))).thenAnswer(inv -> inv.getArgument(0));

        PackageDeleteResponse res = packageDetailService.deletePackage(2L);

        assertThat(pkg.getIsActive()).isFalse();
        assertThat(res.packageId()).isEqualTo(2L);
        verify(repository, never()).delete(any());
        verify(repository).save(pkg);
    }

    @Test
    @DisplayName("PKG-03: updatePackage_valid_updated")
    void updatePackage_valid_updated() {
        when(repository.findById(2L)).thenReturn(Optional.of(pkg));
        when(repository.save(any(WorkoutPackage.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdatePackageRequest req = new UpdatePackageRequest();
        req.setTitle("Gói VIP 1 Tháng");
        req.setPrice(new BigDecimal("750000"));
        req.setDurationMonths(1);

        AdminPackageResponse res = packageDetailService.updatePackage(2L, req);

        assertThat(res.getTitle()).isEqualTo("Gói VIP 1 Tháng");
        assertThat(res.getPrice()).isEqualByComparingTo("750000");
    }

    @Test
    @DisplayName("PKG-04: getPackageStatistics_countsCorrect")
    void getPackageStatistics_countsCorrect() {
        when(repository.findById(2L)).thenReturn(Optional.of(pkg));
        when(enrollmentRepository.countByWorkoutPackageIdAndStatus(2L, EnrollmentStatus.ACTIVE)).thenReturn(15L);
        when(enrollmentRepository.countByWorkoutPackageId(2L)).thenReturn(28L);

        PackageStatisticsResponse res = packageDetailService.getPackageStatistics(2L);

        assertThat(res.activeStudents()).isEqualTo(15L);
        assertThat(res.totalEnrollments()).isEqualTo(28L);
    }
}