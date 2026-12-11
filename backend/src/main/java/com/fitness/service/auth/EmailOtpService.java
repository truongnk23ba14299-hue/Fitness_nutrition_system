package com.fitness.service.auth;

import com.fitness.model.EmailOtpPurpose;
import com.fitness.model.EmailOtpToken;
import com.fitness.repository.EmailOtpTokenRepository;
import lombok.Getter;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class EmailOtpService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final EmailOtpTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    @Getter
    private final int expireMinutes;
    @Getter
    private final int resendCooldownSeconds;
    private final int maxAttempts;
    private final int maxResendsPerHour;

    public record IssuedOtp(String rawOtp, int expiresInSeconds, int resendCooldownSeconds) {}

    @Autowired
    public EmailOtpService(
            EmailOtpTokenRepository tokenRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.otp.expire-minutes:10}") int expireMinutes,
            @Value("${app.otp.resend-cooldown-seconds:60}") int resendCooldownSeconds,
            @Value("${app.otp.max-attempts:5}") int maxAttempts,
            @Value("${app.otp.max-resends-per-hour:5}") int maxResendsPerHour
    ) {
        this.tokenRepository = tokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.expireMinutes = expireMinutes;
        this.resendCooldownSeconds = resendCooldownSeconds;
        this.maxAttempts = maxAttempts;
        this.maxResendsPerHour = maxResendsPerHour;
    }

    @Transactional
    public IssuedOtp issueOtp(String email,
                              EmailOtpPurpose purpose,
                              String fullName,
                              String encodedPassword) {
        LocalDateTime now = LocalDateTime.now();

        Optional<EmailOtpToken> latestOpt = tokenRepository
                .findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(email, purpose);
        if (latestOpt.isPresent()) {
            EmailOtpToken latest = latestOpt.get();
            LocalDateTime nextAllowed = latest.getLastSentAt().plusSeconds(resendCooldownSeconds);
            if (nextAllowed.isAfter(now)) {
                long waitSeconds = Math.max(1, Duration.between(now, nextAllowed).getSeconds() + 1);
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Vui lòng đợi " + waitSeconds + " giây trước khi yêu cầu gửi lại mã OTP."
                );
            }
        }

        long sentLastHour = tokenRepository.countByEmailIgnoreCaseAndPurposeAndCreatedAtAfter(
                email, purpose, now.minusHours(1));
        if (sentLastHour >= maxResendsPerHour) {
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Bạn đã yêu cầu gửi mã OTP quá nhiều lần. Vui lòng thử lại sau 1 giờ."
            );
        }

        List<EmailOtpToken> previousActive = tokenRepository
                .findByEmailIgnoreCaseAndPurposeAndConsumedAtIsNull(email, purpose);
        for (EmailOtpToken prev : previousActive) {
            prev.setConsumedAt(now);
        }
        if (!previousActive.isEmpty()) {
            tokenRepository.saveAll(previousActive);
        }

        String rawOtp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
        EmailOtpToken token = EmailOtpToken.builder()
                .email(email)
                .purpose(purpose)
                .otpHash(passwordEncoder.encode(rawOtp))
                .payloadFullName(fullName)
                .payloadPasswordHash(encodedPassword)
                .attemptCount(0)
                .resendCount((int) sentLastHour)
                .lastSentAt(now)
                .expiresAt(now.plusMinutes(expireMinutes))
                .createdAt(now)
                .build();
        tokenRepository.save(token);

        return new IssuedOtp(rawOtp, expireMinutes * 60, resendCooldownSeconds);
    }

    /**
     * Xác thực và tiêu thụ OTP.
     * BẮT BUỘC noRollbackFor = ResponseStatusException.class để số lần nhập sai (attemptCount)
     * vẫn được commit xuống DB thay vì bị rollback khi trả HTTP 400.
     */
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public EmailOtpToken verifyAndConsume(String email, EmailOtpPurpose purpose, String rawOtp) {
        LocalDateTime now = LocalDateTime.now();
        List<EmailOtpToken> active = tokenRepository.findActiveForUpdate(email, purpose);
        if (active.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Mã xác thực không tồn tại hoặc đã hết hạn. Vui lòng yêu cầu mã mới."
            );
        }

        EmailOtpToken token = active.get(0);
        if (token.getExpiresAt().isBefore(now)) {
            token.setConsumedAt(now);
            tokenRepository.save(token);
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Mã xác thực đã hết hạn. Vui lòng yêu cầu mã mới."
            );
        }

        String cleanedOtp = rawOtp == null ? "" : rawOtp.trim();
        if (!passwordEncoder.matches(cleanedOtp, token.getOtpHash())) {
            int nextAttempts = (token.getAttemptCount() == null ? 0 : token.getAttemptCount()) + 1;
            token.setAttemptCount(nextAttempts);
            if (nextAttempts >= maxAttempts) {
                token.setConsumedAt(now);
                tokenRepository.save(token);
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Bạn đã nhập sai mã quá nhiều lần. Vui lòng yêu cầu mã xác thực mới."
                );
            }
            tokenRepository.save(token);
            int remaining = maxAttempts - nextAttempts;
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Mã xác thực không chính xác (còn " + remaining + " lần thử)."
            );
        }

        token.setConsumedAt(now);
        return tokenRepository.save(token);
    }

    @Scheduled(fixedDelay = 30 * 60_000)
    @Transactional
    public void cleanupExpiredTokens() {
        tokenRepository.deleteByExpiresAtBefore(LocalDateTime.now().minusHours(24));
    }
}
