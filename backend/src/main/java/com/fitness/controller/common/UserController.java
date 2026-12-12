package com.fitness.controller.common;

import com.fitness.dto.auth.ChangePasswordRequest;
import com.fitness.dto.auth.SetPasswordRequest;
import com.fitness.dto.common.UpdateProfileRequest;
import com.fitness.dto.common.UserProfileResponse;
import com.fitness.service.common.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class UserController {

    private final UserService userService;

    @GetMapping("/me")
    public ResponseEntity<UserProfileResponse> getMyProfile(Authentication authentication) {
        String email = authentication.getName();
        return ResponseEntity.ok(userService.getProfile(email));
    }

    @PutMapping("/me")
    public ResponseEntity<UserProfileResponse> updateMyProfile(
            Authentication authentication,
            @Valid @RequestBody UpdateProfileRequest request) {
        String email = authentication.getName();
        return ResponseEntity.ok(userService.updateProfile(email, request));
    }

    @PutMapping("/change-password")
    public ResponseEntity <Map<String, String>> changePassword(
            Authentication authentication,
            @Valid @RequestBody ChangePasswordRequest request) {
        String email = authentication.getName();
        userService.changePassword(email, request);
        return ResponseEntity.ok(Map.of("message", "Đổi mật khẩu thành công!"));
    }

    // Thiết lập mật khẩu lần đầu cho tài khoản đăng nhập bằng Google chưa có mật khẩu
    @PostMapping("/set-password")
    public ResponseEntity<Map<String, String>> setInitialPassword(
            Authentication authentication,
            @Valid @RequestBody SetPasswordRequest request) {
        userService.setInitialPassword(authentication.getName(), request);
        return ResponseEntity.ok(Map.of("message", "Thiết lập mật khẩu thành công!"));
    }
}