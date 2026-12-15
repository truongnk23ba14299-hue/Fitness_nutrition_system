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
     * GET /api/staff/members?keyword=
     * Tra cứu danh sách hội viên theo Tên, SĐT, Email hoặc Mã thẻ
     */
    @Transactional(readOnly = true)
    public List<MemberLookupResponse> searchMembers(String keyword) {
        String cleanKeyword = (keyword != null) ? keyword.trim() : "";
        if (PhoneNumbers.looksLikePhone(cleanKeyword)) {
            String normalized = PhoneNumbers.normalize(cleanKeyword);
            if (normalized != null) cleanKeyword = normalized;
        }

        // Tự động nhận diện nếu nhân viên nhập mã dạng "FL-00007", "FL7", "#7" hoặc "7"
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
     * PUT /api/staff/members/{id}/verify-phone
     * Lễ tân đã đối chiếu SĐT/CCCD tại quầy -> đánh dấu SĐT đã xác thực.
     */
    @Transactional
    public MemberLookupResponse verifyPhone(Long memberId) {
        User user = userRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hội viên với ID: " + memberId));
        if (user.getPhone() == null || user.getPhone().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Hội viên chưa có số điện thoại. Hãy dùng chức năng 'Gắn / thu hồi SĐT' để gắn số trước.");
        }
        if (!user.hasVerifiedPhone()) {
            user.setPhoneVerified(true);
            user.setPhoneVerifiedAt(LocalDateTime.now());
            userRepository.save(user);
            log.info("[STAFF] Đã xác thực SĐT {} cho hội viên #{}", user.getPhone(), user.getId());
        }
        return buildMemberLookupResponse(user, LocalDate.now());
    }

    /**
     * POST /api/staff/members/{id}/reclaim-phone  body { phone }
     * Chủ thật của SĐT đến quầy (đã đối chiếu CCCD): gắn SĐT vào tài khoản {id} và đánh dấu đã xác thực.
     * - SĐT đang thuộc tài khoản khác CHƯA xác thực -> gỡ khỏi tài khoản đó (gửi thông báo).
     * - SĐT đang thuộc tài khoản khác ĐÃ xác thực -> từ chối (409).
     * - Tài khoản kia đăng nhập bằng SĐT (không có email) -> từ chối, vì gỡ số sẽ khiến họ mất tên đăng nhập.
     */
    @Transactional
    public MemberLookupResponse reclaimPhone(Long memberId, String rawPhone) {
        String phone = PhoneNumbers.requireValid(rawPhone);
        User target = userRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hội viên với ID: " + memberId));

        Optional<User> holderOpt = userRepository.findByPhone(phone).filter(u -> !u.getId().equals(target.getId()));
        if (holderOpt.isPresent()) {
            User holder = holderOpt.get();
            if (holder.hasVerifiedPhone()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "SĐT " + phone + " đã được xác thực cho hội viên " + holder.getFullName()
                                + " (FL-" + String.format("%05d", holder.getId()) + "). Không thể thu hồi.");
            }
            if (holder.getEmail() == null || holder.getEmail().isBlank()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "SĐT " + phone + " đang là tên đăng nhập của tài khoản FL-" + String.format("%05d", holder.getId())
                                + " (chưa xác thực). Hãy xác thực trực tiếp trên tài khoản đó nếu đúng chủ số, "
                                + "hoặc liên hệ quản trị viên để xử lý.");
            }
            holder.setPhone(null);
            holder.setPhoneVerified(false);
            holder.setPhoneVerifiedAt(null);
            userRepository.saveAndFlush(holder);
            notificationRepository.save(com.fitness.model.Notification.builder()
                    .user(holder)
                    .type("SYSTEM")
                    .severity("WARNING")
                    .title("Phone number removed from your account")
                    .message("Phone number " + phone + " was verified by its owner at the front desk and moved to their account. "
                            + "Please update the phone number in your profile.")
                    .link("/client/profile")
                    .build());
            log.info("[STAFF] Thu hồi SĐT {} từ hội viên #{} sang #{}", phone, holder.getId(), target.getId());
        }

        // Tài khoản đích đăng nhập bằng SĐT cũ thì không đổi số (sẽ mất tên đăng nhập)
        boolean targetLoginByPhone = target.getEmail() == null || target.getEmail().isBlank();
        if (targetLoginByPhone && target.getPhone() != null && !target.getPhone().equals(phone)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Tài khoản này đăng nhập bằng SĐT " + target.getPhone() + ", không thể đổi sang số khác tại quầy.");
        }

        target.setPhone(phone);
        target.setPhoneVerified(true);
        target.setPhoneVerifiedAt(LocalDateTime.now());
        userRepository.save(target);
        return buildMemberLookupResponse(target, LocalDate.now());
    }

    /**
     * POST /api/staff/members/{id}/reset-password
     * Cấp lại mật khẩu tạm ngẫu nhiên 8 ký tự cho hội viên tại quầy và bật cờ bắt buộc đổi mật khẩu.
     */
    @Transactional
    public StaffResetPasswordResponse resetMemberPassword(Long memberId, String staffLoginId) {
        User target = userRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy hội viên với ID: " + memberId));

        if ("ROLE_ADMIN".equalsIgnoreCase(target.getRole())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không thể cấp lại mật khẩu tài khoản Quản trị viên tại quầy.");
        }
        User actor = staffLoginId == null ? null : userRepository.findByLoginId(staffLoginId).orElse(null);
        boolean isAdmin = actor != null && actor.getRole() != null && actor.getRole().toUpperCase().contains("ADMIN");
        boolean targetIsClient = target.getRole() == null || target.getRole().toUpperCase().contains("CLIENT");
        if (!isAdmin && !targetIsClient) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Lễ tân chỉ được cấp lại mật khẩu cho hội viên!");
        }

        String tempPassword = TempPasswords.generate();
        target.setPassword(passwordEncoder.encode(tempPassword));
        target.setMustChangePassword(true);
        userRepository.save(target);

        String loginIdentifier = (target.getPhone() != null && !target.getPhone().isBlank())
                ? target.getPhone()
                : target.getEmail();
        String memberCode = String.format("FL-%05d", target.getId());
        log.info("[STAFF] Đã cấp lại mật khẩu tạm cho hội viên {} (#{})", memberCode, target.getId());

        return new StaffResetPasswordResponse(
                target.getId(),
                memberCode,
                target.getFullName(),
                loginIdentifier,
                tempPassword,
                "Đã cấp lại mật khẩu tạm cho hội viên " + target.getFullName() + ". Vui lòng yêu cầu hội viên đổi mật khẩu khi đăng nhập."
        );
    }

    /**
     * GET /api/staff/members/{id}/membership
     * Kiểm tra chi tiết thẻ hội viên của 1 học viên cụ thể theo ID
     */
    @Transactional(readOnly = true)
    public MemberLookupResponse getMemberMembership(Long memberId) {
        User user = userRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy học viên với ID: " + memberId
                ));

        return buildMemberLookupResponse(user, LocalDate.now());
    }

    /**
     * Bóc tách gói tập, tính số ngày còn lại và trạng thái thẻ
     */
    private MemberLookupResponse buildMemberLookupResponse(User user, LocalDate today) {
        List<PackageEnrollment> enrollments = packageEnrollmentRepository.findByUserIdOrderByCreatedAtDesc(user.getId());

        // 1. Tìm gói tập ACTIVE còn hạn sử dụng (ưu tiên gói có endDate xa nhất)
        PackageEnrollment currentEnrollment = enrollments.stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE)
                .filter(e -> e.getEndDate() != null && !e.getEndDate().isBefore(today))
                .max((e1, e2) -> e1.getEndDate().compareTo(e2.getEndDate()))
                .orElse(null);

        // 2. Nếu không có gói còn hạn, lấy gói gần nhất đã từng mua để hiện thông tin lịch sử
        if (currentEnrollment == null && !enrollments.isEmpty()) {
            currentEnrollment = enrollments.get(0);
        }

        // 3. Phân định trạng thái thẻ & điều kiện check-in vào phòng tập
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
        String packageTitle = "Chưa đăng ký gói tập";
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

        // 4. Lấy thời gian điểm danh gần nhất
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