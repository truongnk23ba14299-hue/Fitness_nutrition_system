package com.fitness.service.staff;

import com.fitness.exception.CodedResponseException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CheckInTokenServiceTest {

    private static final String SECRET = "checkinQrSecretForUnitTestsAtLeast32BytesLong";
    private static final Instant NOW = Instant.parse("2026-12-12T08:00:00Z");

    private CheckInTokenService service;

    @BeforeEach
    void setUp() {
        service = newService(SECRET);
        service.setClock(Clock.fixed(NOW, ZoneOffset.UTC));
    }

    private CheckInTokenService newService(String secret) {
        CheckInTokenService s = new CheckInTokenService();
        ReflectionTestUtils.setField(s, "secretConfig", secret);
        ReflectionTestUtils.setField(s, "ttlSeconds", 60L);
        s.init();
        return s;
    }

    @Test
    @DisplayName("QR-01: token vừa tạo xác thực được và trả đúng userId")
    void issueThenVerify_returnsUserId() {
        String token = service.issue(7L).token();
        assertThat(token).startsWith("FL2.7.");
        assertThat(service.verify(token)).isEqualTo(7L);
    }

    @Test
    @DisplayName("QR-02: token quá hạn (sau TTL + độ lệch) bị từ chối QR_EXPIRED")
    void expiredToken_rejected() {
        String token = service.issue(7L).token();
        service.setClock(Clock.fixed(NOW.plusSeconds(60 + 11), ZoneOffset.UTC));

        assertThatThrownBy(() -> service.verify(token))
                .isInstanceOf(CodedResponseException.class)
                .extracting("code").isEqualTo("QR_EXPIRED");
    }

    @Test
    @DisplayName("QR-03: sửa userId trong token -> chữ ký sai -> QR_INVALID")
    void tamperedUserId_rejected() {
        String token = service.issue(7L).token();
        String forged = token.replaceFirst("^FL2\\.7\\.", "FL2.8.");

        assertThatThrownBy(() -> service.verify(forged))
                .isInstanceOf(CodedResponseException.class)
                .extracting("code").isEqualTo("QR_INVALID");
    }

    @Test
    @DisplayName("QR-04: mã tĩnh cũ / sai định dạng / rỗng -> QR_INVALID")
    void malformedTokens_rejected() {
        for (String bad : new String[]{null, "", "FITLIFE:7", "FL2.7.abc.sig", "FL2.7.123"}) {
            assertThatThrownBy(() -> service.verify(bad))
                    .isInstanceOf(CodedResponseException.class)
                    .extracting("code").isEqualTo("QR_INVALID");
        }
    }

    @Test
    @DisplayName("QR-05: token ký bằng khóa khác bị từ chối")
    void tokenFromOtherSecret_rejected() {
        CheckInTokenService other = newService("anotherSecretThatIsAlsoAtLeast32BytesLong!!");
        other.setClock(Clock.fixed(NOW, ZoneOffset.UTC));
        String token = other.issue(7L).token();

        assertThatThrownBy(() -> service.verify(token))
                .isInstanceOf(CodedResponseException.class)
                .extracting("code").isEqualTo("QR_INVALID");
    }

    @Test
    @DisplayName("QR-strong: require-strong-secrets=true + secret ngắn -> khởi động thất bại")
    void init_shortSecret_requireStrong_throws() {
        CheckInTokenService s = new CheckInTokenService();
        ReflectionTestUtils.setField(s, "secretConfig", "short");
        ReflectionTestUtils.setField(s, "ttlSeconds", 60L);
        ReflectionTestUtils.setField(s, "requireStrongSecrets", true);

        org.assertj.core.api.Assertions.assertThatThrownBy(s::init).isInstanceOf(IllegalStateException.class);
    }
}
