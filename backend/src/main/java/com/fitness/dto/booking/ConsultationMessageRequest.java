package com.fitness.dto.booking;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class ConsultationMessageRequest {

    @NotBlank(message = "Nội dung tin nhắn không được để trống")
    @Size(max = 2000, message = "Tin nhắn tối đa 2000 ký tự")
    private String content;

    // Chỉ dùng khi HỌC VIÊN gửi và đang tập với nhiều HLV; bỏ trống = HLV phụ trách gần nhất
    private Long trainerId;
}
