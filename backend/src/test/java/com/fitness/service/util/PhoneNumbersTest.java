package com.fitness.service.util;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PhoneNumbersTest {

    @Test
    @DisplayName("PHN-01: chuẩn hóa các biến thể SĐT VN về 0xxxxxxxxx")
    void normalize_variants() {
        assertThat(PhoneNumbers.normalize("0912 345 678")).isEqualTo("0912345678");
        assertThat(PhoneNumbers.normalize("+84912345678")).isEqualTo("0912345678");
        assertThat(PhoneNumbers.normalize("84912345678")).isEqualTo("0912345678");
    }

    @Test
    @DisplayName("PHN-02: đầu số / định dạng không hợp lệ -> false")
    void isValidVnMobile_invalid() {
        assertThat(PhoneNumbers.isValidVnMobile("0123")).isFalse();
        assertThat(PhoneNumbers.isValidVnMobile("abc")).isFalse();
        assertThat(PhoneNumbers.isValidVnMobile("0012345678")).isFalse();
    }

    @Test
    @DisplayName("PHN-03: email hoặc username -> looksLikePhone trả false")
    void looksLikePhone_emailOrUsername_false() {
        assertThat(PhoneNumbers.looksLikePhone("a@x.com")).isFalse();
        assertThat(PhoneNumbers.looksLikePhone("tuan")).isFalse();
    }

    @Test
    @DisplayName("PHN-04: requireValid với chuỗi sai -> ném 400")
    void requireValid_invalid_throws400() {
        assertThatThrownBy(() -> PhoneNumbers.requireValid("123"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}