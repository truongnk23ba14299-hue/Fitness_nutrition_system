package com.fitness.controller.staff;

import com.fitness.dto.staff.MemberLookupResponse;
import com.fitness.dto.staff.StaffResetPasswordResponse;
import com.fitness.service.staff.StaffMemberService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/staff/members")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
@PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
public class StaffMemberController {

    private final StaffMemberService staffMemberService;

    /**
     GET /api/staff/members?keyword=
     * Tra cứu danh sách học viên theo từ khóa (trả về List<MemberLookupResponse>)
     */
    @GetMapping
    public ResponseEntity<List<MemberLookupResponse>> searchMembers(
            @RequestParam(required = false) String keyword) {
        List<MemberLookupResponse> members = staffMemberService.searchMembers(keyword);
        return ResponseEntity.ok(members);
    }
    
    /**
     * GET /api/staff/members/{id}/membership
     * Kiểm tra chi tiết thẻ tập của 1 học viên cụ thể (trả về 1 MemberLookupResponse)
     */
    @GetMapping("/{id}/membership")
    public ResponseEntity<MemberLookupResponse> getMemberMembership(@PathVariable Long id) {
        MemberLookupResponse membership = staffMemberService.getMemberMembership(id);
        return ResponseEntity.ok(membership);
    }

    /**
     * PUT /api/staff/members/{id}/verify-phone — lễ tân xác thực SĐT tại quầy (đã đối chiếu CCCD)
     */
    @PutMapping("/{id}/verify-phone")
    public ResponseEntity<MemberLookupResponse> verifyPhone(@PathVariable Long id) {
        return ResponseEntity.ok(staffMemberService.verifyPhone(id));
    }

    /**
     * POST /api/staff/members/{id}/reclaim-phone  body { "phone": "09..." }
     * Gắn / thu hồi SĐT về tài khoản của chủ thật và đánh dấu đã xác thực
     */
    @PostMapping("/{id}/reclaim-phone")
    public ResponseEntity<MemberLookupResponse> reclaimPhone(@PathVariable Long id,
                                                             @RequestBody java.util.Map<String, String> body) {
        return ResponseEntity.ok(staffMemberService.reclaimPhone(id, body == null ? null : body.get("phone")));
    }

    /**
     * POST /api/staff/members/{id}/reset-password
     * Lễ tân đối chiếu CCCD tại quầy -> cấp lại mật khẩu tạm ngẫu nhiên (bắt buộc đổi khi đăng nhập)
     */
    @PostMapping("/{id}/reset-password")
    public ResponseEntity<StaffResetPasswordResponse> resetPassword(@PathVariable Long id,
                                                                    Authentication authentication) {
        return ResponseEntity.ok(staffMemberService.resetMemberPassword(id, authentication.getName()));
    }
}