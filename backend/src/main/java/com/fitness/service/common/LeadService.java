package com.fitness.service.common;

import com.fitness.dto.common.LeadRequest;
import com.fitness.dto.common.LeadResponse;
import com.fitness.model.ContactLead;
import com.fitness.repository.ContactLeadRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class LeadService {

    private static final Set<String> ALLOWED_STATUSES = Set.of("NEW", "CONTACTED", "CLOSED");

    private final ContactLeadRepository leadRepository;

    @Transactional
    public LeadResponse createLead(LeadRequest request) {
        ContactLead lead = ContactLead.builder()
                .fullName(request.getFullName().trim())
                .email(request.getEmail() != null ? request.getEmail().trim() : null)
                .phone(request.getPhone().trim())
                .topic(request.getTopic() != null ? request.getTopic().trim() : "Tư vấn chung")
                .message(request.getMessage() != null ? request.getMessage().trim() : "Khách hàng để lại thông tin tư vấn")
                .status("NEW")
                .build();

        ContactLead saved = leadRepository.save(lead);

        return LeadResponse.builder()
                .id(saved.getId())
                .fullName(saved.getFullName())
                .email(saved.getEmail())
                .phone(saved.getPhone())
                .topic(saved.getTopic())
                .message(saved.getMessage())
                .status(saved.getStatus())
                .createdAt(saved.getCreatedAt())
                .responseMessage("Gửi yêu cầu tư vấn thành công! Nhân viên chăm sóc khách hàng sẽ liên hệ với bạn trong vòng 24h.")
                .build();
    }

    @Transactional(readOnly = true)
    public List<ContactLead> getAllLeads() {
        return leadRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public ContactLead updateLeadStatus(Long id, String status) {
        String normalized = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_STATUSES.contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Trạng thái không hợp lệ (chỉ nhận NEW, CONTACTED, CLOSED)");
        }
        ContactLead lead = leadRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy yêu cầu tư vấn #" + id));
        lead.setStatus(normalized);
        return leadRepository.save(lead);
    }
}