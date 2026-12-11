package com.fitness.controller.auth;

import com.fitness.config.RegistrationRateLimiter;
import com.fitness.dto.auth.LoginResponse;
import com.fitness.dto.auth.OtpSentResponse;
import com.fitness.dto.auth.RegisterOtpRequest;
import com.fitness.dto.auth.RegisterVerifyOtpRequest;
import com.fitness.service.auth.RegisterService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class RegisterController {

    private final RegisterService registerService;
    private final RegistrationRateLimiter registrationRateLimiter;

    // POST /api/auth/register/request-otp — gửi mã OTP 6 số về email đăng ký
    @PostMapping("/register/request-otp")
    public ResponseEntity<OtpSentResponse> requestRegistrationOtp(@Valid @RequestBody RegisterOtpRequest request,
                                                                  HttpServletRequest httpRequest) {
        registrationRateLimiter.checkAndRecord("register-otp", httpRequest);
        return ResponseEntity.ok(registerService.requestRegistrationOtp(request));
    }

    // POST /api/auth/register/verify-otp — xác minh OTP, tạo tài khoản & đăng nhập luôn
    @PostMapping("/register/verify-otp")
    public ResponseEntity<LoginResponse> verifyRegistrationOtp(@Valid @RequestBody RegisterVerifyOtpRequest request,
                                                               HttpServletRequest httpRequest) {
        registrationRateLimiter.checkAndRecordOtpVerify("register-verify", httpRequest);
        return ResponseEntity.status(HttpStatus.CREATED).body(registerService.verifyRegistrationOtp(request));
    }
}
