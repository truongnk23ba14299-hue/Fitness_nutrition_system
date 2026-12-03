package com.fitness.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RegistrationRateLimiterTest {

    private MockHttpServletRequest reqFrom(String ip) {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr(ip);
        return req;
    }

    @Test
    @DisplayName("RL-01: trong giới hạn 5 lần/giờ -> cho phép cả 5")
    void underLimit_allowed() {
        RegistrationRateLimiter limiter = new RegistrationRateLimiter(5);
        for (int i = 0; i < 5; i++) {
            assertThatCode(() -> limiter.checkAndRecord(reqFrom("10.0.0.1"))).doesNotThrowAnyException();
        }
    }

    @Test
    @DisplayName("RL-02: vượt ngưỡng lần thứ 6 -> chặn 429")
    void overLimit_blocked() {
        RegistrationRateLimiter limiter = new RegistrationRateLimiter(5);
        for (int i = 0; i < 5; i++) {
            limiter.checkAndRecord(reqFrom("10.0.0.1"));
        }

        assertThatThrownBy(() -> limiter.checkAndRecord(reqFrom("10.0.0.1")))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
    }

    @Test
    @DisplayName("RL-03: các IP độc lập nhau -> IP A hết lượt, IP B vẫn đăng ký được")
    void differentIps_independent() {
        RegistrationRateLimiter limiter = new RegistrationRateLimiter(5);
        for (int i = 0; i < 5; i++) {
            limiter.checkAndRecord(reqFrom("10.0.0.1"));
        }

        assertThatCode(() -> limiter.checkAndRecord(reqFrom("10.0.0.2"))).doesNotThrowAnyException();
    }
}