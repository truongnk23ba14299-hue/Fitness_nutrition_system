package com.fitness.dto.common;

import com.fitness.model.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserResponse {

    private Long id;
    private String username;
    private String email;
    private Boolean emailVerified;
    private String phone;
    private Boolean phoneVerified; // Lễ tân đã xác thực SĐT tại quầy (chặn COD / check-in khi false)
    private String fullName;
    private String avatarUrl;
    private String authProvider;
    private Boolean hasPassword;
    private Boolean mustChangePassword;
    private List<String> roles;

    public static UserResponse fromEntity(User user) {
        if (user == null) return null;

        List<String> roleNames = (user.getRole() != null && !user.getRole().isBlank())
                ? List.of(user.getRole())
                : List.of("ROLE_CLIENT");

        return UserResponse.builder()
                .id(user.getId())
                .username(user.getActualUsername())
                .email(user.getEmail())
                .emailVerified(user.hasVerifiedEmail())
                .phone(user.getPhone())
                .phoneVerified(user.hasVerifiedPhone())
                .fullName(user.getFullName())
                .avatarUrl(user.getAvatarUrl())
                .authProvider(user.getAuthProvider())
                .hasPassword(user.hasPassword())
                .mustChangePassword(user.isMustChangePassword())
                .roles(roleNames)
                .build();
    }
}
