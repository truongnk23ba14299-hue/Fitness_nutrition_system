package com.fitness.service.staff;

import java.security.SecureRandom;

/**
 * Sinh mật khẩu tạm ngẫu nhiên an toàn cho tài khoản mới tại quầy POS hoặc khi lễ tân cấp lại mật khẩu.
 */
final class TempPasswords {

    private static final char[] CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".toCharArray();
    private static final SecureRandom RANDOM = new SecureRandom();

    private TempPasswords() {}

    static String generate() {
        StringBuilder sb = new StringBuilder(8);
        sb.append("FL");
        for (int i = 0; i < 6; i++) {
            sb.append(CHARS[RANDOM.nextInt(CHARS.length)]);
        }
        return sb.toString();
    }
}
