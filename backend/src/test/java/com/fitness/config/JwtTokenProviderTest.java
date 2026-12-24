package com.fitness.config;

import com.fitness.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtTokenProviderTest {

    private static final String VALID_SECRET = "fitnessNutritionSystemSuperSecretKey2026SecureKeyWithAtLeast32Bytes";
    private JwtTokenProvider provider;

    @BeforeEach
    void setUp() {
        provider = new JwtTokenProvider();
        ReflectionTestUtils.setField(provider, "jwtSecret", VALID_SECRET);
        ReflectionTestUtils.setField(provider, "jwtExpirationMsConfig", "86400000");
        provider.init();
    }

    private Authentication authForUser(Long id, String email) {
        User user = User.builder().id(id).email(email).role("ROLE_CLIENT").status("ACTIVE").build();
        return new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());
    }

    @Test
    @DisplayName("JWT-01: generateToken chứa subject và claim uid")
    void generateToken_containsSubjectAndUid() {
        String token = provider.generateToken(authForUser(5L, "user5@fit.vn"));

        assertThat(provider.getUsernameFromToken(token)).isEqualTo("user5@fit.vn");
        assertThat(provider.getUserIdFromToken(token)).isEqualTo(5L);
    }

    @Test
    @DisplayName("JWT-02: token hết hạn -> validateToken trả false")
    void validateToken_expired_false() throws InterruptedException {
        ReflectionTestUtils.setField(provider, "jwtExpirationMsConfig", "1");
        provider.init();
        String token = provider.generateToken(authForUser(1L, "a@fit.vn"));
        Thread.sleep(20);

        assertThat(provider.validateToken(token)).isFalse();
    }

    @Test
    @DisplayName("JWT-03: token ký bằng secret khác -> false")
    void validateToken_wrongSignature_false() {
        String token = provider.generateToken(authForUser(1L, "a@fit.vn"));

        JwtTokenProvider otherProvider = new JwtTokenProvider();
        ReflectionTestUtils.setField(otherProvider, "jwtSecret", "anotherCompletelyDifferentSecretKeyWithAtLeast32Bytes123");
        ReflectionTestUtils.setField(otherProvider, "jwtExpirationMsConfig", "86400000");
        otherProvider.init();

        assertThat(otherProvider.validateToken(token)).isFalse();
    }

    @Test
    @DisplayName("JWT-04: sửa payload nhưng giữ nguyên chữ ký -> false")
    void validateToken_tamperedPayload_false() {
        String token = provider.generateToken(authForUser(1L, "a@fit.vn"));
        String[] parts = token.split("\\.");
        String tamperedPayload = Base64.getUrlEncoder().withoutPadding()
                .encodeToString("{\"sub\":\"hacker@fit.vn\",\"uid\":99}".getBytes(StandardCharsets.UTF_8));
        String tamperedToken = parts[0] + "." + tamperedPayload + "." + parts[2];

        assertThat(provider.validateToken(tamperedToken)).isFalse();
    }

    @Test
    @DisplayName("JWT-05: chuỗi rác / rỗng / null -> false, không ném exception")
    void validateToken_garbage_false() {
        assertThat(provider.validateToken("abc")).isFalse();
        assertThat(provider.validateToken("")).isFalse();
        assertThat(provider.validateToken(null)).isFalse();
    }

    @Test
    @DisplayName("JWT-06: secret 10 ký tự -> vẫn khởi tạo bằng random key, token sinh ra validate được")
    void init_shortSecret_fallsBackRandom() {
        ReflectionTestUtils.setField(provider, "jwtSecret", "short10key");
        provider.init();

        String token = provider.generateToken(authForUser(1L, "a@fit.vn"));

        assertThat(provider.validateToken(token)).isTrue();
        assertThat(provider.getUsernameFromToken(token)).isEqualTo("a@fit.vn");
    }

    @Test
    @DisplayName("JWT-06b: require-strong-secrets=true + secret ngắn/rỗng -> khởi động thất bại")
    void init_shortSecret_requireStrong_throws() {
        ReflectionTestUtils.setField(provider, "requireStrongSecrets", true);

        ReflectionTestUtils.setField(provider, "jwtSecret", "short10key");
        assertThatThrownBy(provider::init).isInstanceOf(IllegalStateException.class);

        ReflectionTestUtils.setField(provider, "jwtSecret", "");
        assertThatThrownBy(provider::init).isInstanceOf(IllegalStateException.class);
    }

    @Test
    @DisplayName("JWT-06c: require-strong-secrets=true + secret đủ 32 bytes -> khởi động bình thường")
    void init_strongSecret_requireStrong_ok() {
        ReflectionTestUtils.setField(provider, "requireStrongSecrets", true);
        ReflectionTestUtils.setField(provider, "jwtSecret", VALID_SECRET);
        provider.init();

        String token = provider.generateToken(authForUser(1L, "a@fit.vn"));
        assertThat(provider.validateToken(token)).isTrue();
    }

    @Test
    @DisplayName("JWT-07: expiration-ms không hợp lệ (\"abc\" hoặc \"-5\") -> fallback 86400000")
    void init_invalidExpiration_usesDefault() {
        ReflectionTestUtils.setField(provider, "jwtExpirationMsConfig", "abc");
        provider.init();
        assertThat(provider.getJwtExpirationMs()).isEqualTo(86_400_000L);

        ReflectionTestUtils.setField(provider, "jwtExpirationMsConfig", "-5");
        provider.init();
        assertThat(provider.getJwtExpirationMs()).isEqualTo(86_400_000L);
    }
}