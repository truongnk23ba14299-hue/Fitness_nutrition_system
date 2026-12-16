package com.fitness.controller.auth;

import com.fitness.config.RegistrationRateLimiter;
import com.fitness.dto.auth.ForgotPasswordOtpRequest;
import com.fitness.dto.auth.OtpSentResponse;
import com.fitness.dto.auth.ResetPasswordOtpRequest;
import com.fitness.service.auth.PasswordResetService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth/forgot-password")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class PasswordResetController {

    private final PasswordResetService passwordResetService;
    private final RegistrationRateLimiter registrationRateLimiter;

    @PostMapping("/request-otp")
    public ResponseEntity<OtpSentResponse> requestOtp(@Valid @RequestBody ForgotPasswordOtpRequest request,
                                                      HttpServletRequest httpRequest) {
        registrationRateLimiter.checkAndRecord("forgot-otp", httpRequest);
        return ResponseEntity.ok(passwordResetService.requestPasswordResetOtp(request));
    }

    @PostMapping("/reset")
    public ResponseEntity<Map<String, String>> resetPassword(@Valid @RequestBody ResetPasswordOtpRequest request,
                                                             HttpServletRequest httpRequest) {
        registrationRateLimiter.checkAndRecordOtpVerify("forgot-reset", httpRequest);
        return ResponseEntity.ok(passwordResetService.resetPassword(request));
    }
}
