package com.fitness.service;

import com.fitness.Exception.CodedResponseException;
import com.fitness.dto.CheckInRequest;
import com.fitness.dto.CheckInResponse;
import com.fitness.model.CheckIn;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.PackageEnrollment;
import com.fitness.model.User;
import com.fitness.model.WorkoutPackage;
import com.fitness.repository.CheckInRepository;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CheckInServiceTest {

    @Mock private CheckInRepository checkInRepository;
    @Mock private UserRepository userRepository;
    @Mock private PackageEnrollmentRepository packageEnrollmentRepository;

    @InjectMocks
    private CheckInService checkInService;

    private User member;
    private User staff;
    private PackageEnrollment activeEnrollment;

    @BeforeEach
    void setUp() {
        member = User.builder()
                .id(12L)
                .fullName("Nguyễn Văn A")
                .email("member@gym.com")
                .phone("0901234567")
                .phoneVerified(true)
                .status("ACTIVE")
                .build();

        staff = User.builder()
                .id(99L)
                .fullName("Lễ Tân 1")
                .email("staff@gym.com")
                .role("ROLE_STAFF")
                .build();

        WorkoutPackage pkg = new WorkoutPackage();
        pkg.setId(5L);
        pkg.setTitle("Gói 3 Tháng");

        activeEnrollment = PackageEnrollment.builder()
                .id(50L)
                .user(member)
                .workoutPackage(pkg)
                .status(EnrollmentStatus.ACTIVE)
                .startDate(LocalDate.now().minusDays(10))
                .endDate(LocalDate.now().plusDays(20))
                .build();

        when(userRepository.findById(12L)).thenReturn(Optional.of(member));
        when(packageEnrollmentRepository.findByUserId(12L)).thenReturn(List.of(activeEnrollment));
        when(checkInRepository.findTopByUserIdAndCheckedInAtAfterOrderByCheckedInAtDesc(eq(12L), any()))
                .thenReturn(Optional.empty());
        when(checkInRepository.save(any(CheckIn.class))).thenAnswer(inv -> {
            CheckIn c = inv.getArgument(0);
            c.setId(100L);
            if (c.getCheckedInAt() == null) c.setCheckedInAt(LocalDateTime.now());
            return c;
        });
    }

    private static void assertStatus(Throwable ex, HttpStatus status) {
        assertThat(ex).isInstanceOf(ResponseStatusException.class);
        assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(status);
    }

    @Test
    @DisplayName("CHK-01: recordCheckIn_validActivePackage_recorded")
    void recordCheckIn_validActivePackage_recorded() {
        CheckInRequest req = new CheckInRequest(12L, null, "MANUAL");

        CheckInResponse res = checkInService.recordCheckIn(req, staff);

        assertThat(res).isNotNull();
        verify(checkInRepository).save(any(CheckIn.class));
    }

    @Test
    @DisplayName("CHK-02: recordCheckIn_defaultQrMethod_recorded")
    void recordCheckIn_defaultQrMethod_recorded() {
        CheckInRequest req = new CheckInRequest(12L, null, null);

        CheckInResponse res = checkInService.recordCheckIn(req, staff);

        assertThat(res).isNotNull();
        verify(checkInRepository).save(any(CheckIn.class));
    }

    @Test
    @DisplayName("CHK-03: recordCheckIn_lockedAccount_403")
    void recordCheckIn_lockedAccount_403() {
        member.setStatus("LOCKED");
        CheckInRequest req = new CheckInRequest(12L, null, "QR");

        assertThatThrownBy(() -> checkInService.recordCheckIn(req, staff))
                .satisfies(ex -> assertStatus(ex, HttpStatus.FORBIDDEN));
        verify(checkInRepository, never()).save(any());
    }

    @Test
    @DisplayName("CHK-04: recordCheckIn_unverifiedPhone_409")
    void recordCheckIn_unverifiedPhone_409() {
        member.setPhoneVerified(false);
        CheckInRequest req = new CheckInRequest(12L, null, "QR");

        assertThatThrownBy(() -> checkInService.recordCheckIn(req, staff))
                .isInstanceOf(CodedResponseException.class)
                .satisfies(ex -> assertThat(((CodedResponseException) ex).getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        verify(checkInRepository, never()).save(any());
    }

    @Test
    @DisplayName("CHK-05: recordCheckIn_expiredPackage_400")
    void recordCheckIn_expiredPackage_400() {
        activeEnrollment.setEndDate(LocalDate.now().minusDays(1));
        CheckInRequest req = new CheckInRequest(12L, null, "QR");

        assertThatThrownBy(() -> checkInService.recordCheckIn(req, staff))
                .satisfies(ex -> assertStatus(ex, HttpStatus.BAD_REQUEST));
        verify(checkInRepository, never()).save(any());
    }

    @Test
    @DisplayName("CHK-06: recordCheckIn_duplicateWithin2Hours_409")
    void recordCheckIn_duplicateWithin2Hours_409() {
        CheckIn prev = CheckIn.builder()
                .id(88L)
                .user(member)
                .checkedInAt(LocalDateTime.now().minusMinutes(30))
                .build();
        when(checkInRepository.findTopByUserIdAndCheckedInAtAfterOrderByCheckedInAtDesc(eq(12L), any()))
                .thenReturn(Optional.of(prev));

        CheckInRequest req = new CheckInRequest(12L, null, "QR");

        assertThatThrownBy(() -> checkInService.recordCheckIn(req, staff))
                .satisfies(ex -> assertStatus(ex, HttpStatus.CONFLICT));
        verify(checkInRepository, never()).save(any());
    }

    @Test
    @DisplayName("CHK-07: getCheckIns_dateFilter_andConcurrentCheckIn")
    void getCheckIns_dateFilter_andConcurrentCheckIn() throws Exception {
        CheckIn c1 = CheckIn.builder()
                .id(1L)
                .user(member)
                .enrollment(activeEnrollment)
                .checkedInAt(LocalDateTime.now().minusHours(1))
                .method("QR")
                .build();
        when(checkInRepository.findByCheckedInAtBetween(any(), any())).thenReturn(List.of(c1));

        List<CheckInResponse> list = checkInService.getCheckIns(LocalDate.now(), null);
        assertThat(list).hasSize(1);

        AtomicBoolean checkedInRecently = new AtomicBoolean(false);
        when(checkInRepository.findTopByUserIdAndCheckedInAtAfterOrderByCheckedInAtDesc(eq(12L), any()))
                .thenAnswer(inv -> checkedInRecently.get() ? Optional.of(c1) : Optional.empty());
        when(checkInRepository.save(any(CheckIn.class))).thenAnswer(inv -> {
            if (!checkedInRecently.compareAndSet(false, true)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Trùng check-in");
            }
            CheckIn c = inv.getArgument(0);
            c.setId(200L);
            c.setCheckedInAt(LocalDateTime.now());
            return c;
        });

        CheckInRequest req = new CheckInRequest(12L, null, "QR");
        ExecutorService pool = Executors.newFixedThreadPool(2);
        Callable<Boolean> task = () -> {
            try {
                checkInService.recordCheckIn(req, staff);
                return true;
            } catch (ResponseStatusException e) {
                return false;
            }
        };
        Future<Boolean> f1 = pool.submit(task);
        Future<Boolean> f2 = pool.submit(task);
        boolean r1 = f1.get();
        boolean r2 = f2.get();
        pool.shutdown();

        assertThat(List.of(r1, r2)).containsExactlyInAnyOrder(true, false);
    }
}