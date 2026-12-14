package com.fitness.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LoginRateLimiterTest {

    private MockHttpServletRequest reqFrom(String ip) {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr(ip);
        return req;
    }

    @Test
    @DisplayName("LRL-01: dưới ngưỡng sai mật khẩu -> vẫn cho phép thử đăng nhập")
    void underLimit_allowed() {
        LoginRateLimiter limiter = new LoginRateLimiter(10, 15);
        MockHttpServletRequest req = reqFrom("10.0.1.1");

        for (int i = 0; i < 9; i++) {
            limiter.recordFailure(req);
            assertThatCode(() -> limiter.checkAllowed(req)).doesNotThrowAnyException();
        }
    }

    @Test
    @DisplayName("LRL-02: sai đủ ngưỡng -> chặn 429 Too Many Requests")
    void atLimit_blocked429() {
        LoginRateLimiter limiter = new LoginRateLimiter(10, 15);
        MockHttpServletRequest req = reqFrom("10.0.1.2");

        for (int i = 0; i < 10; i++) {
            limiter.recordFailure(req);
        }

        assertThatThrownBy(() -> limiter.checkAllowed(req))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
    }

    @Test
    @DisplayName("LRL-03: đăng nhập thành công xóa bộ đếm thất bại của IP đó")
    void clearFailures_resetsLockout() {
        LoginRateLimiter limiter = new LoginRateLimiter(3, 15);
        MockHttpServletRequest req = reqFrom("10.0.1.3");

        limiter.recordFailure(req);
        limiter.recordFailure(req);
        limiter.clearFailures(req);

        assertThatCode(() -> limiter.checkAllowed(req)).doesNotThrowAnyException();
        limiter.recordFailure(req);
        assertThatCode(() -> limiter.checkAllowed(req)).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("LRL-04: các IP độc lập không ảnh hưởng nhau")
    void differentIps_independent() {
        LoginRateLimiter limiter = new LoginRateLimiter(2, 15);
        MockHttpServletRequest reqA = reqFrom("10.0.1.4");
        MockHttpServletRequest reqB = reqFrom("10.0.1.5");

        limiter.recordFailure(reqA);
        limiter.recordFailure(reqA);

        assertThatThrownBy(() -> limiter.checkAllowed(reqA)).isInstanceOf(ResponseStatusException.class);
        assertThatCode(() -> limiter.checkAllowed(reqB)).doesNotThrowAnyException();
    }
}
