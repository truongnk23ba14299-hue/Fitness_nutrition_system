package com.fitness.service.util;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class IdempotencyKeysTest {

    @Test
    @DisplayName("PAY-41: normalize handles null, blank, valid keys and throws 400 for invalid format/length")
    void normalize_nullBlankValidInvalid() {
        assertThat(IdempotencyKeys.normalize(null)).isNull();
        assertThat(IdempotencyKeys.normalize("   ")).isNull();
        assertThat(IdempotencyKeys.normalize("abc12345")).isEqualTo("abc12345");
        assertThat(IdempotencyKeys.normalize("  key_12-34  ")).isEqualTo("key_12-34");

        String maxLen64 = "a".repeat(64);
        assertThat(IdempotencyKeys.normalize(maxLen64)).isEqualTo(maxLen64);

        for (String invalid : new String[]{"abc", "a b!@#45678", "a".repeat(65)}) {
            assertThatThrownBy(() -> IdempotencyKeys.normalize(invalid))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.BAD_REQUEST))
                    .hasMessageContaining("Invalid Idempotency-Key");
        }
    }
}
