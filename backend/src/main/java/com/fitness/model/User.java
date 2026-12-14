package com.fitness.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.CreationTimestamp;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User implements UserDetails {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 100)
    private String fullName;

    // Email tùy chọn: tài khoản đăng ký bằng SĐT có thể không có email
    @Column(unique = true, length = 150)
    private String email;

    @ColumnDefault("false")
    @Column(name = "email_verified", nullable = false)
    @Builder.Default
    private Boolean emailVerified = false;

    @Column(name = "email_verified_at")
    private LocalDateTime emailVerifiedAt;

    @Column(name = "username", unique = true, length = 60)
    private String username;

    @Column(name = "google_id", unique = true, length = 100)
    private String googleId;

    @Column(name = "auth_provider", length = 20)
    @Builder.Default
    private String authProvider = "LOCAL";

    // BẢO MẬT: CHẶN TUYỆT ĐỐI KHÔNG CHO PHÉP XUẤT MẬT KHẨU RA JSON
    @JsonIgnore
    @Column(name = "password_hash", nullable = true)
    private String password;

    @JsonIgnore
    @Builder.Default
    @ColumnDefault("false")
    @Column(name = "must_change_password", nullable = false)
    private Boolean mustChangePassword = false;

    @Column(nullable = false, length = 50)
    private String role;

    @ColumnDefault("'ACTIVE'")
    @Column(name = "status", nullable = false, length = 30)
    @Builder.Default
    private String status = "ACTIVE";

    // SĐT chuẩn hóa dạng 0xxxxxxxxx (duy nhất)
    @Column(unique = true, length = 20)
    private String phone;

    // Lễ tân đã đối chiếu SĐT/CCCD tại quầy. false = chưa xác thực
    @ColumnDefault("false")
    @Column(name = "phone_verified", nullable = false)
    @Builder.Default
    private Boolean phoneVerified = false;

    @Column(name = "phone_verified_at")
    private LocalDateTime phoneVerifiedAt;

    @Column(length = 255)
    private String address;
    @Column(name = "height_cm", columnDefinition = "NUMERIC(5,2)")
    private Double heightCm;

    @Column(name = "weight_kg", columnDefinition = "NUMERIC(5,2)")
    private Double weightKg;

    @Column(name = "avatar_url", columnDefinition = "TEXT")
    private String avatarUrl;

    @Column(name = "gender", length = 10)
    private String gender; // MALE, FEMALE, OTHER

    @Column(name = "date_of_birth")
    private java.time.LocalDate dateOfBirth;

    @Column(name = "medical_note", columnDefinition = "TEXT")
    private String medicalNote;
    
    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;


    // === Spring Security UserDetails Implementation ===

    @JsonIgnore
    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        String roleName = (role != null && !role.isBlank()) ? role : "ROLE_CLIENT";
        if (!roleName.startsWith("ROLE_")) {
            roleName = "ROLE_" + roleName;
        }
        return List.of(new SimpleGrantedAuthority(roleName));
    }

    /**
     * Định danh đăng nhập (subject của JWT): email nếu có, nếu không thì SĐT.
     * Tra ngược bằng UserRepository.findByLoginId.
     */
    @JsonIgnore
    @Override
    public String getUsername() {
        return (this.email != null && !this.email.isBlank()) ? this.email : this.phone;
    }

    // Không đặt tên isPhoneVerified() để tránh trùng getter "phoneVerified" khi Jackson serialize
    @JsonIgnore
    public boolean hasVerifiedPhone() {
        return Boolean.TRUE.equals(this.phoneVerified);
    }

    @JsonIgnore
    public boolean hasVerifiedEmail() {
        return Boolean.TRUE.equals(this.emailVerified);
    }

    @JsonIgnore
    public boolean hasPassword() {
        return this.password != null && !this.password.isBlank();
    }

    @JsonIgnore
    public boolean isMustChangePassword() {
        return Boolean.TRUE.equals(this.mustChangePassword);
    }

    @JsonIgnore
    public String getActualUsername() {
        return this.username;
    }

    @JsonIgnore
    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @JsonIgnore
    @Override
    public boolean isAccountNonLocked() {
        return !"LOCKED".equalsIgnoreCase(this.status) && !"BANNED".equalsIgnoreCase(this.status);
    }

    @JsonIgnore
    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @JsonIgnore
    @Override
    public boolean isEnabled() {
        return true;
    }


}
