package com.fitness.config;

import com.fitness.model.User;
import com.fitness.repository.UserRepository;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock private JwtTokenProvider tokenProvider;
    @Mock private UserDetailsService userDetailsService;
    @Mock private UserRepository userRepository;
    @Mock private FilterChain filterChain;

    @InjectMocks
    private JwtAuthenticationFilter filter;

    @BeforeEach
    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("FLT-01: không có token -> SecurityContext rỗng, request vẫn đi tiếp")
    void noToken_noAuthentication() throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest();
        MockHttpServletResponse res = new MockHttpServletResponse();

        filter.doFilter(req, res, filterChain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verify(filterChain).doFilter(req, res);
    }

    @Test
    @DisplayName("FLT-02: token hợp lệ -> set Authentication đúng user")
    void validToken_setsAuthentication() throws Exception {
        User user = User.builder().id(1L).email("a@fit.vn").role("ROLE_CLIENT").status("ACTIVE").build();
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("Authorization", "Bearer valid-token");
        MockHttpServletResponse res = new MockHttpServletResponse();

        when(tokenProvider.validateToken("valid-token")).thenReturn(true);
        when(tokenProvider.getUserIdFromToken("valid-token")).thenReturn(1L);
        when(tokenProvider.getUsernameFromToken("valid-token")).thenReturn("a@fit.vn");
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));

        filter.doFilter(req, res, filterChain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        assertThat(SecurityContextHolder.getContext().getAuthentication().getPrincipal()).isEqualTo(user);
        verify(filterChain).doFilter(req, res);
    }

    @Test
    @DisplayName("FLT-03: token hợp lệ nhưng user đã bị LOCKED -> không xác thực")
    void lockedUserValidToken_notAuthenticated() throws Exception {
        User locked = User.builder().id(1L).email("a@fit.vn").role("ROLE_CLIENT").status("LOCKED").build();
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("Authorization", "Bearer valid-token");
        MockHttpServletResponse res = new MockHttpServletResponse();

        when(tokenProvider.validateToken("valid-token")).thenReturn(true);
        when(tokenProvider.getUserIdFromToken("valid-token")).thenReturn(1L);
        when(tokenProvider.getUsernameFromToken("valid-token")).thenReturn("a@fit.vn");
        when(userRepository.findById(1L)).thenReturn(Optional.of(locked));

        filter.doFilter(req, res, filterChain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verify(filterChain).doFilter(req, res);
    }

    @Test
    @DisplayName("FLT-04: uid=5 đã bị xóa, email được user 9 dùng lại -> KHÔNG được đăng nhập thành user 9")
    void uidDeleted_emailReused_notAuthenticated() throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("Authorization", "Bearer deleted-user-token");
        MockHttpServletResponse res = new MockHttpServletResponse();

        when(tokenProvider.validateToken("deleted-user-token")).thenReturn(true);
        when(tokenProvider.getUserIdFromToken("deleted-user-token")).thenReturn(5L);
        when(tokenProvider.getUsernameFromToken("deleted-user-token")).thenReturn("reused@fit.vn");
        when(userRepository.findById(5L)).thenReturn(Optional.empty());

        filter.doFilter(req, res, filterChain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verifyNoInteractions(userDetailsService);
    }
}