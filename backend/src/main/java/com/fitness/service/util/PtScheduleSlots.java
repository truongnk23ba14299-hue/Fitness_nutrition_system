package com.fitness.service.util;

import java.time.LocalTime;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Khung giờ cố định (90 phút) và lịch học theo tuần cho lớp kèm riêng PT.
 */
public final class PtScheduleSlots {

    public record SlotDef(String code, LocalTime startTime, LocalTime endTime) {}

    public static final List<SlotDef> STANDARD_SLOTS = List.of(
            new SlotDef("06:00-07:30", LocalTime.of(6, 0), LocalTime.of(7, 30)),
            new SlotDef("08:00-09:30", LocalTime.of(8, 0), LocalTime.of(9, 30)),
            new SlotDef("14:00-15:30", LocalTime.of(14, 0), LocalTime.of(15, 30)),
            new SlotDef("16:00-17:30", LocalTime.of(16, 0), LocalTime.of(17, 30)),
            new SlotDef("18:00-19:30", LocalTime.of(18, 0), LocalTime.of(19, 30)),
            new SlotDef("19:30-21:00", LocalTime.of(19, 30), LocalTime.of(21, 0))
    );

    public static final Set<String> VALID_DAYS = Set.of("MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN");
    public static final List<String> WEEKLY_PATTERNS = List.of("MON,WED,FRI", "TUE,THU,SAT", "DAILY");

    private PtScheduleSlots() {}

    public static SlotDef findByCode(String rawCode) {
        if (rawCode == null || rawCode.isBlank()) {
            return null;
        }
        String normalized = rawCode.trim().replace(" ", "");
        return STANDARD_SLOTS.stream()
                .filter(s -> s.code().equals(normalized))
                .findFirst()
                .orElse(null);
    }

    public static SlotDef matchByStartTime(LocalTime time) {
        if (time == null) {
            return null;
        }
        LocalTime truncated = LocalTime.of(time.getHour(), time.getMinute());
        return STANDARD_SLOTS.stream()
                .filter(s -> s.startTime().equals(truncated))
                .findFirst()
                .orElse(null);
    }

    public static String normalizeScheduleDays(String raw) {
        if (raw == null || raw.isBlank()) {
            return "MON,WED,FRI";
        }
        String trimmed = raw.trim().toUpperCase(Locale.ROOT).replace(" ", "");
        if ("DAILY".equals(trimmed) || "ALL".equals(trimmed)) {
            return "DAILY";
        }
        Set<String> tokens = Arrays.stream(trimmed.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (tokens.isEmpty() || !VALID_DAYS.containsAll(tokens)) {
            return null;
        }
        return String.join(",", tokens);
    }

    public static Set<String> expandDays(String pattern) {
        if (pattern == null || pattern.isBlank() || "DAILY".equalsIgnoreCase(pattern.trim())) {
            return VALID_DAYS;
        }
        return Arrays.stream(pattern.trim().toUpperCase(Locale.ROOT).split(","))
                .map(String::trim)
                .filter(VALID_DAYS::contains)
                .collect(Collectors.toSet());
    }

    public static boolean daysOverlap(String patternA, String patternB) {
        Set<String> a = expandDays(patternA);
        Set<String> b = expandDays(patternB);
        for (String day : a) {
            if (b.contains(day)) {
                return true;
            }
        }
        return false;
    }
}
