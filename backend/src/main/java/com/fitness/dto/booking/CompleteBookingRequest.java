package com.fitness.dto.booking;

import jakarta.validation.constraints.Size;

public record CompleteBookingRequest(@Size(max = 2000) String trainerNote) {}
