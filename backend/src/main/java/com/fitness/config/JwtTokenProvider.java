package com.fitness.config;

import com.fitness.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Component
public class JwtTokenProvider {

    // Khóa bí mật mặc định tối thiểu 256 bits (32 bytes) cho thuật toán HMAC-SHA256
    @Value("${app.jwt.secret:fitnessNutritionSystemSuperSecretKey2026SecureKeyWithAtLeast32Bytes}")
    private String jwtSecret;

    @Value("${app.jwt.expiration-ms:86400000}") // 1 ngày mặc định (24 giờ)
    private long jwtExpirationMs;

    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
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
