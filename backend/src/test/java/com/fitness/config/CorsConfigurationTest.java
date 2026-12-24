package com.fitness.config;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CorsConfigurationTest {

    private final SecurityConfig securityConfig = new SecurityConfig();

    private CorsConfiguration configFor(String origins) {
        CorsConfigurationSource source = securityConfig.corsConfigurationSource(origins);
        HttpServletRequest request = new MockHttpServletRequest("GET", "/api/products");
        return source.getCorsConfiguration(request);
    }

    @Test
    @DisplayName("CORS-01: chỉ origin nằm trong danh sách được chấp nhận (có trim khoảng trắng)")
    void onlyConfiguredOriginsAllowed() {
        CorsConfiguration cfg = configFor("https://fitlife.example.com, http://localhost:5173");

        assertThat(cfg.checkOrigin("https://fitlife.example.com")).isEqualTo("https://fitlife.example.com");
        assertThat(cfg.checkOrigin("http://localhost:5173")).isEqualTo("http://localhost:5173");
        assertThat(cfg.checkOrigin("https://evil.example.com")).isNull();
        assertThat(cfg.checkOrigin("http://localhost:9999")).isNull();
    }

    @Test
    @DisplayName("CORS-02: danh sách rỗng -> không khởi động (không mở toàn bộ origin)")
    void emptyOrigins_throws() {
        assertThatThrownBy(() -> securityConfig.corsConfigurationSource(" , "))
                .isInstanceOf(IllegalStateException.class);
    }
}
