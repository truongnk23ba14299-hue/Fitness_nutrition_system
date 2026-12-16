package com.fitness.service.staff;

import com.fitness.dto.staff.CheckInRequest;
import com.fitness.dto.staff.CheckInResponse;
import com.fitness.model.CheckIn;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.PackageEnrollment;
import com.fitness.model.User;
import com.fitness.repository.CheckInRepository;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class CheckInService {

    private final CheckInRepository checkInRepository;
    private final UserRepository userRepository;
    private final PackageEnrollmentRepository packageEnrollmentRepository;
    private final CheckInTokenService checkInTokenService;

    private static final DateTimeFormatter TIME_FORMATTER = DateTimeFormatter.ofPattern("HH:mm - dd/MM/yyyy");

    /**
- POST /api/checkins
- Check in a member via QR. Prevents duplicate scans within 2 hours by returning 409 CONFLICT.
     */
    @Transactional
    public CheckInResponse recordCheckIn(CheckInRequest request, User staff) {

        // Normalize scan method (used across both token verification and saving)
        String method = (request.method() != null && !request.method().isBlank())
                ? request.method().trim().toUpperCase()
                : "QR";

        // QR/SCANNER requires a signed dynamic token; MANUAL = receptionist looks up & verifies directly
        if (!"MANUAL".equals(method)) {
            Long tokenUserId = checkInTokenService.verify(request.qrToken());
            if (!tokenUserId.equals(request.userId())) {
                throw new com.fitness.exception.CodedResponseException(
                        HttpStatus.BAD_REQUEST, "QR_INVALID",
                        "QR code does not match the selected member.");
            }
        }

        User member = userRepository.findById(request.userId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Member not found with ID: " + request.userId()
                ));


        if ("LOCKED".equalsIgnoreCase(member.getStatus())
                || "BANNED".equalsIgnoreCase(member.getStatus())
                || "INACTIVE".equalsIgnoreCase(member.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Member account (" + member.getFullName() + ") is locked or inactive!"
            );
        }

        // Phone number not verified by receptionist -> deny gym entry (receptionist checks ID card and clicks "Verify & check-in")
        if (!member.hasVerifiedPhone()) {
            throw new com.fitness.exception.CodedResponseException(
                    HttpStatus.CONFLICT,
                    "PHONE_NOT_VERIFIED",
                    "Member " + member.getFullName() + " has not verified their phone number"
                            + (member.getPhone() != null ? " (" + member.getPhone() + ")" : " (no phone number)")
                            + ". Please verify their phone number/ID before checking in."
            );
        }

        // DUPLICATE SCAN PREVENTION RULE WITHIN 2 HOURS -> RETURN HTTP 409 CONFLICT
        LocalDateTime twoHoursAgo = LocalDateTime.now().minusHours(2);
        Optional<CheckIn> recentCheckIn = checkInRepository
                .findTopByUserIdAndCheckedInAtAfterOrderByCheckedInAtDesc(member.getId(), twoHoursAgo);

        if (recentCheckIn.isPresent()) {
            CheckIn prev = recentCheckIn.get();
            String checkInTimeStr = prev.getCheckedInAt().format(TIME_FORMATTER);
            log.warn(">>> [CHECKIN 409] Member {} ({}) duplicate scan at {}",
                    member.getFullName(), member.getId(), checkInTimeStr);
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Member " + member.getFullName() + " just scanned their card at " + checkInTimeStr + " (Less than 2 hours ago)!"
            );
        }

        LocalDate today = LocalDate.now();
        PackageEnrollment enrollment = null;
        if (request.enrollmentId() != null) {
            enrollment = packageEnrollmentRepository.findById(request.enrollmentId())
                    .filter(e -> e.getUser() != null && e.getUser().getId().equals(member.getId()))
                    .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                    .filter(e -> e.getEndDate() != null && !e.getEndDate().isBefore(today))
                    .orElse(null);
        }

        if (enrollment == null) {
            List<PackageEnrollment> enrollments = packageEnrollmentRepository.findByUserId(member.getId());
            enrollment = enrollments.stream()
                    .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                    .filter(e -> e.getEndDate() != null && !e.getEndDate().isBefore(today))
                    .findFirst()
                    .orElse(null);
        }

        if (enrollment == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Member " + member.getFullName() + " currently has no active workout package or the package has expired!"
            );
        }

        CheckIn checkIn = CheckIn.builder()
                .user(member)
                .enrollment(enrollment)
                .method(method)
                .staff(staff)
                .checkedInAt(LocalDateTime.now())
                .build();

        CheckIn saved = checkInRepository.save(checkIn);
        log.info(">>> [CHECKIN SUCCESS] Member {} (ID: {}) checked in via {} by staff {}",
                member.getFullName(), member.getId(), method, staff != null ? staff.getFullName() : "System");

        return CheckInResponse.fromEntity(saved);
    }

     /**
- GET /api/checkins?date=YYYY-MM-DD&limit=N
- 1. If date is provided: Retrieve the check-in list for that date (used for counting total visitors today)
- 2. If date is not provided: Retrieve the N most recent check-ins (used for Dashboard)
     */
    @Transactional(readOnly = true)
    public List<CheckInResponse> getCheckIns(LocalDate date, Integer limit) {
        if (date != null) {
            LocalDateTime start = date.atStartOfDay();
            LocalDateTime end = date.atTime(LocalTime.MAX);
            List<CheckIn> list = checkInRepository.findByCheckedInAtBetween(start, end);

            // If a limit is also passed by the user, slice according to limit; otherwise return all visitors for the day
            if (limit != null && limit > 0 && list.size() > limit) {
                list = list.subList(0, limit);
            }

            return list.stream()
                    .map(CheckInResponse::fromEntity)
                    .toList();
        }

        // By default, if nothing is passed, retrieve the 10 most recent check-ins
        int pageSize = (limit != null && limit > 0) ? limit : 10;
        return checkInRepository.findRecentCheckIns(PageRequest.of(0, pageSize))
                .stream()
                .map(CheckInResponse::fromEntity)
                .toList();
    }
}