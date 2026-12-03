package com.fitness.service;

import com.fitness.config.JwtTokenProvider;
import com.fitness.dto.LoginResponse;
import com.fitness.dto.PhoneRegisterRequest;
import com.fitness.model.User;
import com.fitness.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RegisterServiceTest {

    @Mock private UserRepository userRepository;
    @Spy  private PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    @Mock private JwtTokenProvider jwtTokenProvider;

    @InjectMocks
    private RegisterService registerService;

    @Test
    @DisplayName("REG-01: mật khẩu xác nhận không khớp -> 400")
    void registerWithPhone_passwordMismatch_400() {
        PhoneRegisterRequest req = new PhoneRegisterRequest("Nguyen A", "0912345678", null, "123456", "654321");

        assertThatThrownBy(() -> registerService.registerWithPhone(req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Mật khẩu xác nhận không khớp!");
    }

    @Test
    @DisplayName("REG-02: SĐT đã tồn tại -> 409")
    void registerWithPhone_phoneExists_409() {
        when(userRepository.existsByPhone("0912345678")).thenReturn(true);
        PhoneRegisterRequest req = new PhoneRegisterRequest("Nguyen A", "0912345678", null, "123456", "123456");

        assertThatThrownBy(() -> registerService.registerWithPhone(req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    @DisplayName("REG-03: Email trùng không phân biệt hoa thường -> 409")
    void registerWithPhone_emailExistsIgnoreCase_409() {
        when(userRepository.existsByPhone("0912345678")).thenReturn(false);
        when(userRepository.existsByEmailIgnoreCase("a@x.com")).thenReturn(true);
        PhoneRegisterRequest req = new PhoneRegisterRequest("Nguyen A", "0912345678", "A@X.COM", "123456", "123456");

        assertThatThrownBy(() -> registerService.registerWithPhone(req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.CONFLICT))
                .hasMessageContaining("Email này đã được sử dụng!");
    }

    @Test
    @DisplayName("REG-04: đăng ký hợp lệ -> role ROLE_CLIENT, mật khẩu băm BCrypt")
    void registerWithPhone_valid_passwordHashedRoleClient() {
        when(userRepository.existsByPhone("0912345678")).thenReturn(false);
        when(userRepository.existsByEmailIgnoreCase("a@x.com")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(55L);
            return u;
        });
        when(jwtTokenProvider.generateToken(any())).thenReturn("reg-jwt");

        PhoneRegisterRequest req = new PhoneRegisterRequest("Nguyen A", "+84912345678", "a@x.com", "123456", "123456");
        LoginResponse res = registerService.registerWithPhone(req);

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User saved = captor.getValue();

        assertThat(saved.getPhone()).isEqualTo("0912345678");
        assertThat(saved.getRole()).isEqualTo("ROLE_CLIENT");
        assertThat(saved.getPassword()).isNotEqualTo("123456");
        assertThat(passwordEncoder.matches("123456", saved.getPassword())).isTrue();
        assertThat(res.getAccessToken()).isEqualTo("reg-jwt");
    }
}