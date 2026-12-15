package com.fitness.service.auth;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DisposableEmailCheckerTest {

    private final DisposableEmailChecker checker = new DisposableEmailChecker();

    @Test
    @DisplayName("EMAIL-01: chuẩn hóa chữ hoa & khoảng trắng cho email hợp lệ")
    void normalizeAndValidate_validEmails_normalized() {
        assertThat(checker.normalizeAndValidate("  Tuan.Nguyen@Gmail.COM "))
                .isEqualTo("tuan.nguyen@gmail.com");
        assertThat(checker.normalizeAndValidate("student@fpt.edu.vn"))
                .isEqualTo("student@fpt.edu.vn");
        assertThat(checker.normalizeAndValidate("member@icloud.com"))
                .isEqualTo("member@icloud.com");
    }

    @Test
    @DisplayName("EMAIL-02: từ chối định dạng email không hợp lệ")
    void normalizeAndValidate_invalidFormat_400() {
        assertThatThrownBy(() -> checker.normalizeAndValidate("not-an-email"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));

        assertThatThrownBy(() -> checker.normalizeAndValidate("a..b@gmail.com"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    @DisplayName("EMAIL-03: chặn domain email dùng một lần (disposable)")
    void normalizeAndValidate_disposableDomain_400() {
        for (String disposable : new String[]{
                "abc@mailinator.com",
                "spam@10minutemail.com",
                "fake@yopmail.com",
                "sub@mail.tempmail.com"
        }) {
            assertThatThrownBy(() -> checker.normalizeAndValidate(disposable))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("Temporary/disposable emails are not supported");
        }
    }
}
