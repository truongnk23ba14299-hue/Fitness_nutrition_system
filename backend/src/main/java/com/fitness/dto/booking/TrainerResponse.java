package com.fitness.dto.booking;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fitness.model.Trainer;

public record TrainerResponse(
        Long id,
        String fullName,
        String avatarUrl,
        String bio,
        Integer experienceYears,
        Double rating,
        String specialty,
        Boolean isActive,
        Integer maxClasses,
        Long activeClasses,
        Long remainingClasses,
        // Chỉ có trong response admin; API công khai bỏ hẳn 2 trường này khỏi JSON
        @JsonInclude(JsonInclude.Include.NON_NULL) Long userId,
        @JsonInclude(JsonInclude.Include.NON_NULL) String userEmail
) {
    /**
     * Dùng cho API công khai (/api/trainers/**): không kèm tài khoản liên kết,
     * tránh lộ email/SĐT đăng nhập của HLV cho người dùng ẩn danh.
     */
    public static TrainerResponse fromEntity(Trainer trainer) {
        return fromEntity(trainer, 0L);
    }

    public static TrainerResponse fromEntity(Trainer trainer, long activeClasses) {
        if (trainer == null) {
            return null;
        }
        return build(trainer, activeClasses, null, null);
    }

    /**
     * Dùng cho API admin (/api/admin/trainers/**): kèm user ID và định danh đăng nhập
     * (email, hoặc SĐT nếu tài khoản không có email) của tài khoản liên kết.
     */
    public static TrainerResponse fromEntityAdmin(Trainer trainer) {
        return fromEntityAdmin(trainer, 0L);
    }

    public static TrainerResponse fromEntityAdmin(Trainer trainer, long activeClasses) {
        if (trainer == null) {
            return null;
        }
        Long linkedUserId = trainer.getUser() != null ? trainer.getUser().getId() : null;
        String linkedIdentifier = null;
        if (trainer.getUser() != null) {
            linkedIdentifier = (trainer.getUser().getEmail() != null && !trainer.getUser().getEmail().isBlank())
                    ? trainer.getUser().getEmail()
                    : trainer.getUser().getPhone();
        }
        return build(trainer, activeClasses, linkedUserId, linkedIdentifier);
    }

    private static TrainerResponse build(Trainer trainer, long activeClasses, Long userId, String userEmail) {
        int max = trainer.getMaxClasses() != null && trainer.getMaxClasses() > 0 ? trainer.getMaxClasses() : 5;
        long active = Math.max(0L, activeClasses);
        long remaining = Math.max(0L, max - active);
        return new TrainerResponse(
                trainer.getId(),
                trainer.getFullName(),
                trainer.getAvatarUrl(),
                trainer.getBio(),
                trainer.getExperienceYears(),
                trainer.getRating(),
                trainer.getSpecialty(),
                trainer.getIsActive(),
                max,
                active,
                remaining,
                userId,
                userEmail
        );
    }
}
