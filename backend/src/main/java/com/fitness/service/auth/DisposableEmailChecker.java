package com.fitness.service.auth;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Chuẩn hóa email và chặn các tên miền email dùng một lần (disposable email) để chống tài khoản rác.
 */
@Component
public class DisposableEmailChecker {

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "^[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}$"
    );

    private static final Set<String> DISPOSABLE_DOMAINS = Set.of(
            "10minutemail.com",
            "10minutemail.net",
            "20minutemail.com",
            "burnermail.io",
            "dispostable.com",
            "dropmail.me",
            "emailondeck.com",
            "fakeinbox.com",
            "getairmail.com",
            "getnada.com",
            "grr.la",
            "guerrillamail.biz",
            "guerrillamail.com",
            "guerrillamail.de",
            "guerrillamail.net",
            "guerrillamail.org",
            "guerrillamailblock.com",
            "inboxkitten.com",
            "mailcatch.com",
            "maildrop.cc",
            "mailinator.com",
            "mailnesia.com",
            "mintemail.com",
            "minutemailbox.com",
            "mohmal.com",
            "mytemp.email",
            "sharklasers.com",
            "spam4.me",
            "spamgourmet.com",
            "temp-mail.io",
            "temp-mail.org",
            "tempail.com",
            "tempmail.com",
            "tempmail.net",
            "tempmailo.com",
            "tempr.email",
            "throwawaymail.com",
            "trashmail.com",
            "trashmail.net",
            "yopmail.com",
            "yopmail.fr",
            "yopmail.net"
    );

    public String normalizeBasic(String rawEmail) {
        if (rawEmail == null || rawEmail.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email không được để trống");
        }
        String normalized = rawEmail.trim().toLowerCase(Locale.ROOT);
        if (normalized.length() > 150
                || normalized.contains("..")
                || !EMAIL_PATTERN.matcher(normalized).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email không đúng định dạng");
        }
        int atIndex = normalized.indexOf('@');
        String local = normalized.substring(0, atIndex);
        String domain = normalized.substring(atIndex + 1);
        if (local.startsWith(".") || local.endsWith(".") || domain.startsWith(".") || domain.startsWith("-")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email không đúng định dạng");
        }
        return normalized;
    }

    public String normalizeAndValidate(String rawEmail) {
        String normalized = normalizeBasic(rawEmail);
        String domain = normalized.substring(normalized.indexOf('@') + 1);
        if (isDisposableDomain(domain)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Không hỗ trợ email tạm thời/dùng một lần. Vui lòng sử dụng Gmail hoặc email cá nhân thật."
            );
        }
        return normalized;
    }

    public boolean isDisposableDomain(String domain) {
        if (domain == null || domain.isBlank()) {
            return false;
        }
        String d = domain.toLowerCase(Locale.ROOT);
        if (DISPOSABLE_DOMAINS.contains(d)) {
            return true;
        }
        for (String blocked : DISPOSABLE_DOMAINS) {
            if (d.endsWith("." + blocked)) {
                return true;
            }
        }
        return false;
    }
}
