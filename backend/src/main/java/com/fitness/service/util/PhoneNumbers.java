package com.fitness.service.util;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.regex.Pattern;

/**
 * Chuẩn hóa & kiểm tra SĐT di động Việt Nam.
 * Dạng lưu trong DB: 0xxxxxxxxx (10 chữ số).
 */
public final class PhoneNumbers {

    // Đầu số di động VN hiện hành: 03[2-9], 05[25689], 07[06-9], 08[1-9], 09x
    private static final Pattern VN_MOBILE = Pattern.compile("^0(3[2-9]|5[25689]|7[06-9]|8[1-9]|9\\d)\\d{7}$");
    // Chuỗi trông giống SĐT (chỉ gồm số, khoảng trắng, . - + ( ))
    private static final Pattern PHONE_LIKE = Pattern.compile("^\\+?[\\d\\s.()\\-]{9,16}$");

    private PhoneNumbers() {}

    /** +84 912 345 678 / 84912345678 / 0912.345.678 -> 0912345678 ; null nếu rỗng */
    public static String normalize(String raw) {
        if (raw == null) return null;
        String digits = raw.replaceAll("[^\\d+]", "");
        if (digits.isEmpty()) return null;
        if (digits.startsWith("+84")) digits = "0" + digits.substring(3);
        else if (digits.startsWith("84") && digits.length() == 11) digits = "0" + digits.substring(2);
        return digits.replace("+", "");
    }

    public static boolean isValidVnMobile(String normalized) {
        return normalized != null && VN_MOBILE.matcher(normalized).matches();
    }

    /** Chuỗi đăng nhập có phải SĐT không (để chuẩn hóa trước khi tra cứu) */
    public static boolean looksLikePhone(String input) {
        return input != null && !input.contains("@") && PHONE_LIKE.matcher(input.trim()).matches();
    }

    /** Chuẩn hóa + kiểm tra; sai định dạng -> 400 */
    public static String requireValid(String raw) {
        String normalized = normalize(raw);
        if (!isValidVnMobile(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Invalid phone number. Please enter a 10-digit Vietnamese mobile number (e.g. 0912345678).");
        }
        return normalized;
    }
}
