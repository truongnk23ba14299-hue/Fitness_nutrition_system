package com.fitness.Exception;

import org.springframework.http.HttpStatusCode;
import org.springframework.web.server.ResponseStatusException;

/**
 * ResponseStatusException kèm mã lỗi nghiệp vụ (VD: PHONE_NOT_VERIFIED) để frontend
 * nhận diện và hiện thao tác phù hợp thay vì so khớp nội dung thông báo.
 */
public class CodedResponseException extends ResponseStatusException {

    private final String code;

    public CodedResponseException(HttpStatusCode status, String code, String reason) {
        super(status, reason);
        this.code = code;
    }

    public String getCode() {
        return code;
    }
}
