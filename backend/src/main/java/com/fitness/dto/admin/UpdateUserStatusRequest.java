package com.fitness.dto.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record UpdateUserStatusRequest(
        @NotBlank(message = "Status must not be blank")
        @Pattern(regexp = "^(ACTIVE|LOCKED)$", message = "Status can only be ACTIVE or LOCKED")
        String status
) {}