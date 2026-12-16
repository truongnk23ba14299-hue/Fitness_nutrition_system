package com.fitness.dto.staff;
import java.time.Instant;

public record CheckInQrTokenResponse (
      String token,
      Instant expiresAt,
      long refreshAfterSeconds
) {}
