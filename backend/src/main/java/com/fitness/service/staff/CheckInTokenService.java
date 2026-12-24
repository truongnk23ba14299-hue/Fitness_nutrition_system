package com.fitness.service.staff;
import com.fitness.exception.CodedResponseException;
import jakarta.annotation.PostConstruct;
import lombok.Getter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;


@Slf4j
@Service
public class CheckInTokenService {
    public static final String PREFIX = "FL2";
    public static final String HMAC_ALG = "HmacSHA256";
    public static final int MIN_SECRET_BYTES = 32;
    private static final long CLOCK_SKEW_SECONDS = 10;

    @Value("${app.checkin.qr-secret:}")
    private String secretConfig;

    @Value("${app.security.require-strong-secrets:false}")
    private boolean requireStrongSecrets;

    @Getter
    @Value("${app.checkin.qr-ttl-seconds:60}")
    private long ttlSeconds;
    private byte[] secret;
    private Clock clock = Clock.systemUTC();

    @PostConstruct
    public void init() {
        byte[] configured = secretConfig == null ? new byte[0] : secretConfig.getBytes(StandardCharsets.UTF_8);
        if (configured.length < MIN_SECRET_BYTES) {
            if (requireStrongSecrets) {
                throw new IllegalStateException("app.checkin.qr-secret (CHECKIN_QR_SECRET) must be at least "
                        + MIN_SECRET_BYTES + " bytes when app.security.require-strong-secrets=true");
            }
            log.warn("app.checkin.qr-secret is shorter than {} bytes, generating a temporary random key "
                    + "(existing QR codes will become invalid when the server restarts).", MIN_SECRET_BYTES);
            configured = new byte[MIN_SECRET_BYTES];
            new SecureRandom().nextBytes(configured);
        }
        this.secret = configured;
        if (ttlSeconds <= 0) {
            ttlSeconds = 60;
        }
    }

    public IssuedToken issue(Long userId) {
        long exp = Instant.now(clock).getEpochSecond() + ttlSeconds;
        String body = PREFIX + "." + userId + "." + exp;
        return new IssuedToken(body + "." + sign(body), Instant.ofEpochSecond(exp));
    }

    public Long verify(String token) {
        if (token == null || token.isBlank()) {
            throw invalid();
        }
        String[] parts = token.trim().split("\\.");
        if (parts.length != 4 || !PREFIX.equals(parts[0])) {
            throw invalid();
        }

        long userId;
        long exp;
        try {
            userId = Long.parseLong(parts[1]);
            exp = Long.parseLong(parts[2]);
        } catch (NumberFormatException e) {
            throw invalid();
        }
        String body = parts[0] + "." + parts[1] + "." + parts[2];
        byte[] expected = sign(body).getBytes(StandardCharsets.US_ASCII);
        byte[] actual = parts[3].getBytes(StandardCharsets.US_ASCII);
        if (!MessageDigest.isEqual(expected, actual)) {
            throw invalid();
        }

        long now = Instant.now(clock).getEpochSecond();
        if (now > exp + CLOCK_SKEW_SECONDS) {
            throw new CodedResponseException(HttpStatus.BAD_REQUEST, "QR_EXPIRED",
                    "QR code has expired. Please ask the member to reopen their check-in card in the app.");
        }
        return userId;
    }

    private String sign(String body) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALG);
            mac.init(new SecretKeySpec(secret, HMAC_ALG));
            byte[] raw = mac.doFinal(body.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Unable to sign check-in QR code", e);
        }
    }

    private static CodedResponseException invalid() {
        return new CodedResponseException(HttpStatus.BAD_REQUEST, "QR_INVALID",
                "QR code is invalid or has been tampered with.");
    }

    void setClock(Clock clock) {
        this.clock = clock;
    }

    public record IssuedToken(String token, Instant expiresAt) {}
}





