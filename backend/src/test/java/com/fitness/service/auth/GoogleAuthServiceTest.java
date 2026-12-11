package com.fitness.service.auth;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GoogleAuthServiceTest {

    @Test
    @DisplayName("GGL-01: Google ID token giả / không hợp lệ -> 401")
    void verifyGoogleToken_invalid_401() throws Exception {
        GoogleAuthService service = new GoogleAuthService("test-client-id");
        GoogleIdTokenVerifier mockVerifier = mock(GoogleIdTokenVerifier.class);
        when(mockVerifier.verify("fake-token")).thenReturn(null);
        ReflectionTestUtils.setField(service, "verifier", mockVerifier);

        assertThatThrownBy(() -> service.verifyGoogleToken("fake-token"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }
}