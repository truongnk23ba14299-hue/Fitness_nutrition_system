package com.fitness.dto.auth;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class LoginRequest {

    /**
- Unified input field: accepts both username and email.
     */
    private String identifier;

    /**
- Keeps the legacy email field for 100% compatibility with existing Postman collections / legacy clients.
     */
    private String email;

    @NotBlank(message = "Password must not be blank")
    private String password;

    /**
- Always returns a unified value for the Service layer:
- prioritizes the new identifier; falls back to email if legacy clients only send email.
     */
    public String getIdentifier() {
        if (identifier != null && !identifier.isBlank()) {
            return identifier;
        }
        return email;
    }
}