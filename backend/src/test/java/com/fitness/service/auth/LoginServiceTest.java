package com.fitness.service.auth;

import com.fitness.config.JwtTokenProvider;
import com.fitness.dto.auth.GoogleUserInfo;
import com.fitness.dto.auth.LoginRequest;
import com.fitness.dto.auth.LoginResponse;
import com.fitness.model.User;
import com.fitness.repository.UserRepository;
import com.fitness.service.common.FileStorageService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LoginServiceTest {

    @Mock private AuthenticationManager authenticationManager;
    @Mock private UserRepository userRepository;
    @Mock private JwtTokenProvider jwtTokenProvider;
    @Mock private FileStorageService fileStorageService;

    @InjectMocks
    private LoginService loginService;

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private User activeLocalUser() {
        return User.builder()
                .id(1L)
                .fullName("Nguyen Van A")
                .email("a@fit.vn")
                .username("tuannguyen")
                .phone("0912345678")
                .password("$2a$10$hashedPassword")
                .authProvider("LOCAL")
                .role("ROLE_CLIENT")
                .status("ACTIVE")
                .build();
    }

    @Test
    @DisplayName("AUT-01: loginId rỗng -> 400")
    void login_emptyLoginId_400() {
        LoginRequest req = new LoginRequest("   ", null, "123456");

        assertThatThrownBy(() -> loginService.login(req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Vui lòng nhập số điện thoại, tên đăng nhập hoặc email");
    }

    @Test
    @DisplayName("AUT-02: đăng nhập bằng email đúng -> trả JWT + UserResponse")
    void login_byEmail_success() {
        User user = activeLocalUser();
        Authentication auth = new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());

        when(userRepository.findByLoginId("a@fit.vn")).thenReturn(Optional.of(user));
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class))).thenReturn(auth);
        when(jwtTokenProvider.generateToken(auth)).thenReturn("jwt-token");

        LoginResponse res = loginService.login(new LoginRequest("a@fit.vn", null, "123456"));

        assertThat(res.getAccessToken()).isEqualTo("jwt-token");
        assertThat(res.getTokenType()).isEqualTo("Bearer");
        assertThat(res.getUser().getEmail()).isEqualTo("a@fit.vn");
    }

    @Test
    @DisplayName("AUT-03: đăng nhập bằng các biến thể SĐT (0912345678 / +84912345678) -> chuẩn hóa cùng 1 user")
    void login_byPhoneVariants_success() {
        User user = activeLocalUser();
        Authentication auth = new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());

        when(userRepository.findByLoginId("0912345678")).thenReturn(Optional.of(user));
        when(authenticationManager.authenticate(argThat(t -> "0912345678".equals(t.getPrincipal())))).thenReturn(auth);
        when(jwtTokenProvider.generateToken(auth)).thenReturn("jwt-phone");

        LoginResponse r1 = loginService.login(new LoginRequest("0912345678", null, "123456"));
        LoginResponse r2 = loginService.login(new LoginRequest("+84912345678", null, "123456"));

        assertThat(r1.getAccessToken()).isEqualTo("jwt-phone");
        assertThat(r2.getAccessToken()).isEqualTo("jwt-phone");
    }

    @Test
    @DisplayName("AUT-04: đăng nhập bằng username không phân biệt hoa thường -> thành công")
    void login_byUsernameCaseInsensitive_success() {
        User user = activeLocalUser();
        Authentication auth = new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());

        when(userRepository.findByLoginId("TuanNguyen")).thenReturn(Optional.of(user));
        when(authenticationManager.authenticate(argThat(t -> "TuanNguyen".equals(t.getPrincipal())))).thenReturn(auth);
        when(jwtTokenProvider.generateToken(auth)).thenReturn("jwt-user");

        LoginResponse res = loginService.login(new LoginRequest("TuanNguyen", null, "123456"));

        assertThat(res.getAccessToken()).isEqualTo("jwt-user");
        assertThat(res.getUser().getUsername()).isEqualTo("tuannguyen");
    }

    @Test
    @DisplayName("AUT-05: sai mật khẩu -> 401")
    void login_wrongPassword_401() {
        User user = activeLocalUser();
        when(userRepository.findByLoginId("a@fit.vn")).thenReturn(Optional.of(user));
        when(authenticationManager.authenticate(any())).thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> loginService.login(new LoginRequest("a@fit.vn", null, "wrong")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED))
                .hasMessageContaining("hoặc mật khẩu không chính xác");
    }

    @Test
    @DisplayName("AUT-06: user không tồn tại -> 401 cùng thông báo với sai mật khẩu")
    void login_unknownUser_401SameMessage() {
        when(userRepository.findByLoginId("noone@fit.vn")).thenReturn(Optional.empty());
        when(authenticationManager.authenticate(any())).thenThrow(new UsernameNotFoundException("Not found"));

        assertThatThrownBy(() -> loginService.login(new LoginRequest("noone@fit.vn", null, "123456")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> {
                    ResponseStatusException rse = (ResponseStatusException) ex;
                    assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
                    assertThat(rse.getReason()).isEqualTo("Tên đăng nhập/Email hoặc mật khẩu không chính xác");
                });
    }

    @Test
    @DisplayName("AUT-07: tài khoản bị khóa -> 403")
    void login_lockedAccount_403() {
        User user = activeLocalUser();
        user.setStatus("LOCKED");
        when(userRepository.findByLoginId("a@fit.vn")).thenReturn(Optional.of(user));
        when(authenticationManager.authenticate(any())).thenThrow(new LockedException("Locked"));

        assertThatThrownBy(() -> loginService.login(new LoginRequest("a@fit.vn", null, "123456")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN))
                .hasMessageContaining("Tài khoản của bạn đã bị khóa");
    }

    @Test
    @DisplayName("AUT-08: Google email đã gắn với Google ID khác -> 409")
    void processGoogleUser_emailLinkedToOtherGoogle_409() {
        User existing = activeLocalUser();
        existing.setGoogleId("old-google-id");

        when(userRepository.findByGoogleId("new-google-id")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("a@fit.vn")).thenReturn(Optional.of(existing));

        GoogleUserInfo info = new GoogleUserInfo("new-google-id", "a@fit.vn", "A", null);

        assertThatThrownBy(() -> loginService.processGoogleUser(info))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.CONFLICT))
                .hasMessageContaining("Email này đã được liên kết với một tài khoản Google khác");
    }

    @Test
    @DisplayName("AUT-09: Google user mới, username bị trùng -> sinh username có hậu tố duy nhất")
    void processGoogleUser_newUser_createdWithUniqueUsername() {
        when(userRepository.findByGoogleId("gid-1")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("tuan@fit.vn")).thenReturn(Optional.empty());
        when(userRepository.existsByUsernameIgnoreCase("tuan")).thenReturn(true);
        when(userRepository.existsByUsernameIgnoreCase(argThat(u -> u != null && u.startsWith("tuan_")))).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(10L);
            return u;
        });
        when(jwtTokenProvider.generateToken(any())).thenReturn("google-jwt");

        LoginResponse res = loginService.processGoogleUser(new GoogleUserInfo("gid-1", "tuan@fit.vn", "Tuan", null));

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertThat(captor.getValue().getActualUsername()).startsWith("tuan_");
        assertThat(captor.getValue().getRole()).isEqualTo("ROLE_CLIENT");
        assertThat(res.getAccessToken()).isEqualTo("google-jwt");
        verify(fileStorageService, org.mockito.Mockito.never()).storeGoogleAvatar(anyString(), anyString());
    }
}