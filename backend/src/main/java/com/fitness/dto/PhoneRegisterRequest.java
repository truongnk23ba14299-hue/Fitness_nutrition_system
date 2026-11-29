package com.fitness.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Body cho POST /api/auth/register-phone — đăng ký nhanh bằng SĐT + mật khẩu (không OTP).
 * SĐT được lễ tân xác thực tại quầy khi khách đến tập lần đầu.
 */
public record PhoneRegisterRequest(
        @NotBlank(message = "Họ và tên không được để trống")
        @Size(max = 100, message = "Họ và tên tối đa 100 ký tự")
        String fullName,

        @NotBlank(message = "Số điện thoại không được để trống")
        String phone,

        // Email không bắt buộc
        @Email(message = "Email không đúng định dạng")
        @Size(max = 150, message = "Email tối đa 150 ký tự")
        String email,

        @NotBlank(message = "Mật khẩu không được để trống")
        @Size(min = 6, max = 100, message = "Mật khẩu từ 6 đến 100 ký tự")
        String password,

        @NotBlank(message = "Vui lòng xác nhận lại mật khẩu")
        String confirmPassword
) {}
