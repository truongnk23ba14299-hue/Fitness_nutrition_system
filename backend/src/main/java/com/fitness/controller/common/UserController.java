package com.fitness.controller.common;

import com.fitness.dto.auth.ChangePasswordRequest;
import com.fitness.dto.auth.SetPasswordRequest;
import com.fitness.dto.common.UpdateProfileRequest;
import com.fitness.dto.common.UserProfileResponse;
import com.fitness.dto.staff.CheckInQrTokenResponse;
import com.fitness.model.User;
import com.fitness.service.common.UserService;
import com.fitness.service.staff.CheckInTokenService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class UserController {

    private final UserService userService;
    private final CheckInTokenService checkInTokenService;

    @GetMapping("/me")
    public ResponseEntity<UserProfileResponse> getMyProfile(Authentication authentication) {
        String email = authentication.getName();
        return ResponseEntity.ok(userService.getProfile(email));
    }

    /** Mã QR check-in động của hội viên đang đăng nhập (hết hạn sau ~60s). */
    @GetMapping("/me/checkin-token")
    public ResponseEntity<CheckInQrTokenResponse> getMyCheckInToken(@AuthenticationPrincipal User user) {
        CheckInTokenService.IssuedToken issued = checkInTokenService.issue(user.getId());
        long refreshAfter = Math.max(5, checkInTokenService.getTtlSeconds() / 2);
        return ResponseEntity.ok(new CheckInQrTokenResponse(issued.token(), issued.expiresAt(), refreshAfter));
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
        return ResponseEntity.ok(Map.of("message", "Password changed successfully!"));
    }

    // Thiết lập mật khẩu lần đầu cho tài khoản đăng nhập bằng Google chưa có mật khẩu
    @PostMapping("/set-password")
    public ResponseEntity<Map<String, String>> setInitialPassword(
            Authentication authentication,
            @Valid @RequestBody SetPasswordRequest request) {
        userService.setInitialPassword(authentication.getName(), request);
        return ResponseEntity.ok(Map.of("message", "Password set successfully!"));
    }
}