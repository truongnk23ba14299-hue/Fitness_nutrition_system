package com.fitness.dto.auth;
import jakarta.validation.constraints.NotBlank;

public record GoogleLoginRequest (
     @NotBlank(message="Google Id Token is required")
     String idToken
){ }
