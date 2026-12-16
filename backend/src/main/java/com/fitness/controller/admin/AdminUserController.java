package com.fitness.controller.admin;

import com.fitness.dto.admin.AdminUpdateUserRequest;
import com.fitness.dto.admin.UpdateUserStatusRequest;
import com.fitness.dto.admin.UserManagementResponse;
import com.fitness.service.common.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
@PreAuthorize("hasAnyRole('ADMIN', 'STAFF')")
public class AdminUserController {

    private final UserService userService;

    // 1. GET /api/admin/users: Xem danh sách user (hỗ trợ lọc ?role=CLIENT&keyword=tuan)
    @GetMapping
    public ResponseEntity<List<UserManagementResponse>> getAllUsers(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String keyword) {
        return ResponseEntity.ok(userService.getAllUsersForAdmin(role, keyword));
    }

    // 2. PUT /api/admin/users/{id}/status: Khóa hoặc Mở khóa tài khoản (ACTIVE / LOCKED)
    @PutMapping("/{id}/status")
    public ResponseEntity<UserManagementResponse> updateUserStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserStatusRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(userService.updateUserStatus(id, request, authentication.getName()));
    }

    // 3. PUT /api/admin/users/{id}: Chỉ ADMIN được sửa toàn bộ thông tin, tài khoản & mật khẩu
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserManagementResponse> updateUserByAdmin(
            @PathVariable Long id,
            @Valid @RequestBody AdminUpdateUserRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(userService.updateUserByAdmin(id, request, authentication.getName()));
    }
}