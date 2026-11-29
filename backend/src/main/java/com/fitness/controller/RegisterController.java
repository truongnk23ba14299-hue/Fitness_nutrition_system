package com.fitness.controller;

import com.fitness.config.RegistrationRateLimiter;
import com.fitness.dto.LoginResponse;
import com.fitness.dto.PhoneRegisterRequest;
import com.fitness.service.RegisterService;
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

    // POST /api/auth/register-phone — đăng ký bằng SĐT + mật khẩu, trả token để đăng nhập luôn
    @PostMapping("/register-phone")
    public ResponseEntity<LoginResponse> registerWithPhone(@Valid @RequestBody PhoneRegisterRequest request,
                                                           HttpServletRequest httpRequest) {
        registrationRateLimiter.checkAndRecord(httpRequest);
        return ResponseEntity.status(HttpStatus.CREATED).body(registerService.registerWithPhone(request));
    }
}
