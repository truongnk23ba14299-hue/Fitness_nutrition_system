package com.fitness.service.staff;

import com.fitness.dto.staff.MemberLookupResponse;
import com.fitness.dto.staff.StaffResetPasswordResponse;
import com.fitness.model.CheckIn;
import com.fitness.model.EnrollmentStatus;
import com.fitness.model.PackageEnrollment;
import com.fitness.model.User;
import com.fitness.repository.CheckInRepository;
import com.fitness.repository.PackageEnrollmentRepository;
import com.fitness.repository.UserRepository;
import com.fitness.service.util.PhoneNumbers;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class StaffMemberService {

    private final UserRepository userRepository;
    private final PackageEnrollmentRepository packageEnrollmentRepository;
    private final CheckInRepository checkInRepository;
    private final PasswordEncoder passwordEncoder;
    private final com.fitness.repository.NotificationRepository notificationRepository;

    /**
- GET /api/staff/members?keyword=
- Search member list by Name, Phone number, Email, or Card code
     */
    @Transactional(readOnly = true)
    public List<MemberLookupResponse> searchMembers(String keyword) {
        String cleanKeyword = (keyword != null) ? keyword.trim() : "";
        if (PhoneNumbers.looksLikePhone(cleanKeyword)) {
            String normalized = PhoneNumbers.normalize(cleanKeyword);
            if (normalized != null) cleanKeyword = normalized;
        }

        // Automatically recognize if staff enters codes like "FL-00007", "FL7", "#7", or "7"
        Long searchId = null;
        if (cleanKeyword.matches("^(?i)(FL[-_#]?)?\\d+$") || cleanKeyword.matches("^#\\d+$")) {
            try {
                searchId = Long.parseLong(cleanKeyword.replaceAll("[^0-9]", ""));
            } catch (NumberFormatException ignored) {}
        }

        List<User> users = userRepository.searchMembers(cleanKeyword, searchId);
        LocalDate today = LocalDate.now();

        return users.stream()
                .map(user -> buildMemberLookupResponse(user, today))
                .toList();
    }

    /**
- PUT /api/staff/members/{id}/verify-phone
- Receptionist has verified Phone/ID card at the counter -> mark phone number as verified.
     */
    @Transactional
    public MemberLookupResponse verifyPhone(Long memberId) {
        User user = userRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found with ID: " + memberId));
        if (user.getPhone() == null || user.getPhone().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Member does not have a phone number yet. Please use 'Attach / Reclaim Phone' to attach a number first.");
        }
        if (!user.hasVerifiedPhone()) {
            user.setPhoneVerified(true);
            user.setPhoneVerifiedAt(LocalDateTime.now());
            userRepository.save(user);
            log.info("[STAFF] Verified phone {} for member #{}", user.getPhone(), user.getId());
        }
        return buildMemberLookupResponse(user, LocalDate.now());
    }

    /**
- POST /api/staff/members/{id}/reclaim-phone  body { phone }
- True owner of the phone number arrives at the counter (ID verified): attach phone to account {id} and mark as verified.
- - Phone belongs to another UNVERIFIED account -> remove from that account (send notification).
- - Phone belongs to another VERIFIED account -> reject (409).
- - The other account logs in using Phone (no email) -> reject, because removing the number would make them lose their login ID.
     */
    @Transactional
    public MemberLookupResponse reclaimPhone(Long memberId, String rawPhone) {
        String phone = PhoneNumbers.requireValid(rawPhone);
        User target = userRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found with ID: " + memberId));

        Optional<User> holderOpt = userRepository.findByPhone(phone).filter(u -> !u.getId().equals(target.getId()));
        if (holderOpt.isPresent()) {
            User holder = holderOpt.get();
            if (holder.hasVerifiedPhone()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Phone number " + phone + " is already verified for member " + holder.getFullName()
                                + " (FL-" + String.format("%05d", holder.getId()) + "). Cannot reclaim.");
            }
            if (holder.getEmail() == null || holder.getEmail().isBlank()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Phone number " + phone + " is currently the login ID of account FL-" + String.format("%05d", holder.getId())
                                + " (unverified). Please verify directly on that account if they are the true owner, "
                                + "or contact an administrator for assistance.");
            }
            holder.setPhone(null);
            holder.setPhoneVerified(false);
            holder.setPhoneVerifiedAt(null);
            userRepository.saveAndFlush(holder);
            notificationRepository.save(com.fitness.model.Notification.builder()
                    .user(holder)
                    .type("SYSTEM")
                    .severity("WARNING")
                    .title("Phone number removed from account")
                    .message("Phone number " + phone + " has been verified by its owner at the counter and transferred to their account. "
                            + "Please update your phone number in your profile.")
                    .link("/client/profile")
                    .build());
            log.info("[STAFF] Reclaimed phone {} from member #{} to #{}", phone, holder.getId(), target.getId());
        }

        // If the target account logs in using its old phone number, do not change it (would lose login ID)
        boolean targetLoginByPhone = target.getEmail() == null || target.getEmail().isBlank();
        if (targetLoginByPhone && target.getPhone() != null && !target.getPhone().equals(phone)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "This account logs in with phone number " + target.getPhone() + ", cannot change to another number at the counter.");
        }

        target.setPhone(phone);
        target.setPhoneVerified(true);
        target.setPhoneVerifiedAt(LocalDateTime.now());
        userRepository.save(target);
        return buildMemberLookupResponse(target, LocalDate.now());
    }

    /**
- POST /api/staff/members/{id}/reset-password
- Issue a random 8-character temporary password for a member at the counter and enable the force-password-change flag.
     */
    @Transactional
    public StaffResetPasswordResponse resetMemberPassword(Long memberId, String staffLoginId) {
        User target = userRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found with ID: " + memberId));

        if ("ROLE_ADMIN".equalsIgnoreCase(target.getRole())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Cannot reset Administrator account password at the counter.");
        }
        User actor = staffLoginId == null ? null : userRepository.findByLoginId(staffLoginId).orElse(null);
        boolean isAdmin = actor != null && actor.getRole() != null && actor.getRole().toUpperCase().contains("ADMIN");
        boolean targetIsClient = target.getRole() == null || target.getRole().toUpperCase().contains("CLIENT");
        if (!isAdmin && !targetIsClient) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Receptionists can only reset passwords for members!");
        }

        String tempPassword = TempPasswords.generate();
        target.setPassword(passwordEncoder.encode(tempPassword));
        target.setMustChangePassword(true);
        userRepository.save(target);

        String loginIdentifier = (target.getPhone() != null && !target.getPhone().isBlank())
                ? target.getPhone()
                : target.getEmail();
        String memberCode = String.format("FL-%05d", target.getId());
        log.info("[STAFF] Issued temporary password for member {} (#{})", memberCode, target.getId());

        return new StaffResetPasswordResponse(
                target.getId(),
                memberCode,
                target.getFullName(),
                loginIdentifier,
                tempPassword,
                "Temporary password issued for member " + target.getFullName() + ". Please ask the member to change their password upon login."
        );
    }

    /**
- GET /api/staff/members/{id}/membership
- Check membership card details of a specific member by ID
     */
    @Transactional(readOnly = true)
    public MemberLookupResponse getMemberMembership(Long memberId) {
        User user = userRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Member not found with ID: " + memberId
                ));

        return buildMemberLookupResponse(user, LocalDate.now());
    }

    /**
- Extract workout package details, calculate remaining days, and determine card status
     */
    private MemberLookupResponse buildMemberLookupResponse(User user, LocalDate today) {
        List<PackageEnrollment> enrollments = packageEnrollmentRepository.findByUserIdOrderByCreatedAtDesc(user.getId());

        // 1. Find an active, non-expired workout package (prioritizing the package with the furthest endDate)
        PackageEnrollment currentEnrollment = enrollments.stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                .filter(e -> e.getEndDate() != null && !e.getEndDate().isBefore(today))
                .max((e1, e2) -> e1.getEndDate().compareTo(e2.getEndDate()))
                .orElse(null);

        // 2. If no valid package exists, retrieve the most recently purchased package to display historical info
        if (currentEnrollment == null && !enrollments.isEmpty()) {
            currentEnrollment = enrollments.get(0);
        }

        // 3. Determine card status & gym check-in eligibility
        boolean isUserLocked = "LOCKED".equalsIgnoreCase(user.getStatus());
        boolean isPackageValid = currentEnrollment != null &&
                currentEnrollment.getStatus() == EnrollmentStatus.ACTIVE &&
                currentEnrollment.getEndDate() != null &&
                !currentEnrollment.getEndDate().isBefore(today);

        boolean canCheckIn = !isUserLocked && isPackageValid;

        String status;
        Integer remainingDays = null;
        Long enrollmentId = null;
        Long packageId = null;
        String packageTitle = "No workout package enrolled";
        Integer durationMonths = null;
        BigDecimal packagePrice = null;
        LocalDate startDate = null;
        LocalDate endDate = null;
        Long trainerId = null;
        String trainerName = null;
        String benefits = null;
        String scheduleDetails = null;

        if (isUserLocked) {
            status = "LOCKED";
        } else if (currentEnrollment == null) {
            status = "NO_PACKAGE";
        } else {
            enrollmentId = currentEnrollment.getId();
            packagePrice = currentEnrollment.getTotalPrice();
            startDate = currentEnrollment.getStartDate();
            endDate = currentEnrollment.getEndDate();

            if (currentEnrollment.getWorkoutPackage() != null) {
                var wp = currentEnrollment.getWorkoutPackage();
                packageId = wp.getId();
                packageTitle = wp.getTitle();
                durationMonths = wp.getDurationMonths();
                benefits = wp.getBenefits();
                scheduleDetails = wp.getScheduleDetails();
            }

            if (currentEnrollment.getTrainer() != null) {
                trainerId = currentEnrollment.getTrainer().getId();
                trainerName = currentEnrollment.getTrainer().getFullName();
            }

            if (endDate != null) {
                remainingDays = (int) ChronoUnit.DAYS.between(today, endDate);
                if (isPackageValid) {
                    status = "ACTIVE";
                } else {
                    status = "EXPIRED";
                }
            } else {
                status = (currentEnrollment.getStatus() != null) ? currentEnrollment.getStatus().name() : "ACTIVE";
            }
        }

        // 4. Retrieve the most recent check-in timestamp
        Optional<CheckIn> lastCheckIn = checkInRepository.findTopByUserIdOrderByCheckedInAtDesc(user.getId());
        LocalDateTime lastCheckInAt = lastCheckIn.map(CheckIn::getCheckedInAt).orElse(null);
        String lastCheckInMethod = lastCheckIn.map(CheckIn::getMethod).orElse(null);

        String memberCode = String.format("FL-%05d", user.getId());

        return MemberLookupResponse.builder()
                .id(user.getId())
                .memberCode(memberCode)
                .fullName(user.getFullName())
                .email(user.getEmail())
                .phone(user.getPhone())
                .phoneVerified(user.hasVerifiedPhone())
                .address(user.getAddress())
                .avatarUrl(user.getAvatarUrl())
                .gender(user.getGender())
                .dateOfBirth(user.getDateOfBirth())
                .userStatus(user.getStatus() != null ? user.getStatus() : "ACTIVE")
                .enrollmentId(enrollmentId)
                .packageId(packageId)
                .packageTitle(packageTitle)
                .durationMonths(durationMonths)
                .packagePrice(packagePrice)
                .startDate(startDate)
                .endDate(endDate)
                .remainingDays(remainingDays)
                .trainerId(trainerId)
                .trainerName(trainerName)
                .benefits(benefits)
                .scheduleDetails(scheduleDetails)
                .canCheckIn(canCheckIn)
                .status(status)
                .lastCheckInAt(lastCheckInAt)
                .lastCheckInMethod(lastCheckInMethod)
                .build();
    }
}