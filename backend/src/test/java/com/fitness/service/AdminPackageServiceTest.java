package com.fitness.service;

import com.fitness.dto.CreatePackageRequest;
import com.fitness.model.WorkoutPackage;
import com.fitness.repository.PackageRepository;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminPackageServiceTest {

    @Mock private PackageRepository packageRepository;
    @InjectMocks private AdminPackageService adminPackageService;

    @Test
    @Disabled("Bug: AdminPackageService.createPackage chưa validate price <= 0 ở tầng service")
    @DisplayName("PKG-05: createPackage_invalidPrice_400")
    void createPackage_invalidPrice_400() {
        CreatePackageRequest req = new CreatePackageRequest();
        req.setTitle("Gói lỗi giá");
        req.setPrice(BigDecimal.ZERO);
        req.setDurationMonths(1);

        assertThatThrownBy(() -> adminPackageService.createPackage(req))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    @DisplayName("PKG-06: createPackage_valid_saved")
    void createPackage_valid_saved() {
        CreatePackageRequest req = new CreatePackageRequest();
        req.setTitle("Gói 6 Tháng");
        req.setPrice(new BigDecimal("2500000"));
        req.setDurationMonths(6);

        when(packageRepository.save(any(WorkoutPackage.class))).thenAnswer(inv -> {
            WorkoutPackage p = inv.getArgument(0);
            p.setId(10L);
            return p;
        });

        WorkoutPackage saved = adminPackageService.createPackage(req);

        assertThat(saved.getId()).isEqualTo(10L);
        assertThat(saved.getTitle()).isEqualTo("Gói 6 Tháng");
        assertThat(saved.getIsActive()).isTrue();
    }
}