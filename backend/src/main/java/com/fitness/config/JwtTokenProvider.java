package com.fitness.config;

import com.fitness.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Slf4j
@Component
public class JwtTokenProvider {

    public static final long DEFAULT_EXPIRATION_MS = 86_400_000L; // 1 ngày mặc định (24 giờ)
    private static final int MIN_SECRET_BYTES = 32;

    // Khóa bí mật tối thiểu 256 bits (32 bytes) cho HMAC-SHA256. KHÔNG có giá trị mặc định trong code.
    @Value("${app.jwt.secret:}")
    private String jwtSecret;

    // true (profile prod) -> secret yếu/thiếu làm ứng dụng không khởi động thay vì tự sinh key tạm
    @Value("${app.security.require-strong-secrets:false}")
    private boolean requireStrongSecrets;

    @Value("${app.jwt.expiration-ms:86400000}")
    private String jwtExpirationMsConfig;

    private SecretKey signingKey;
    private long jwtExpirationMs = DEFAULT_EXPIRATION_MS;

    @PostConstruct
    public void init() {
        byte[] secretBytes = jwtSecret == null ? new byte[0] : jwtSecret.getBytes(StandardCharsets.UTF_8);
        if (secretBytes.length < MIN_SECRET_BYTES) {
            if (requireStrongSecrets) {
                throw new IllegalStateException("app.jwt.secret (JWT_SECRET) must be at least "
                        + MIN_SECRET_BYTES + " bytes when app.security.require-strong-secrets=true");
            }
            log.warn("app.jwt.secret is shorter than {} bytes ({} bytes), generating temporary random key.",
                    MIN_SECRET_BYTES, secretBytes.length);
            this.signingKey = Jwts.SIG.HS256.key().build();
        } else {
            this.signingKey = Keys.hmacShaKeyFor(secretBytes);
        }

        long parsedExpiration = DEFAULT_EXPIRATION_MS;
        if (jwtExpirationMsConfig != null && !jwtExpirationMsConfig.isBlank()) {
            try {
                long candidate = Long.parseLong(jwtExpirationMsConfig.trim());
                if (candidate > 0) {
                    parsedExpiration = candidate;
                } else {
                    log.warn("app.jwt.expiration-ms ({}) <= 0, using default {} ms", candidate, DEFAULT_EXPIRATION_MS);
                }
            } catch (NumberFormatException ex) {
                log.warn("Invalid app.jwt.expiration-ms ('{}'), using default {} ms.",
                        jwtExpirationMsConfig, DEFAULT_EXPIRATION_MS);
            }
        }
        this.jwtExpirationMs = parsedExpiration;
    }

    private SecretKey getSigningKey() {
        if (signingKey == null) {
            init();
        }
        return signingKey;
    }

    long getJwtExpirationMs() {
        return jwtExpirationMs;
    }

    // 1. Sinh Token từ thông tin Authentication sau khi đăng nhập thành công (kèm claim uid bất biến)
    public String generateToken(Authentication authentication) {
        String username = authentication.getName();
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + jwtExpirationMs);

        var builder = Jwts.builder()
                .subject(username)
                .issuedAt(now)
                .expiration(expiryDate);

        if (authentication.getPrincipal() instanceof User u && u.getId() != null) {
            builder.claim("uid", u.getId());
        }

        return builder.signWith(getSigningKey()).compact();
    }

    // 2. Lấy username (email hoặc SĐT) từ JWT Token
    public String getUsernameFromToken(String token) {
        return getClaims(token).getSubject();
    }

    // Lấy userId bất biến từ claim "uid" (trả null nếu là token cũ chưa có uid)
    public Long getUserIdFromToken(String token) {
        Object raw = getClaims(token).get("uid");
        if (raw instanceof Number num) {
            return num.longValue();
        }
        if (raw instanceof String str && !str.isBlank()) {
            try {
                return Long.parseLong(str.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private Claims getClaims(String token) {
        return Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    // 3. Kiểm tra tính hợp lệ của TOKEN
    public boolean validateToken(String token) {
        try {
            Jwts.parser()
                    .verifyWith(getSigningKey())
                    .build()
                    .parseSignedClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }
}