package com.fitness.controller.common;

import com.fitness.dto.common.LeadRequest;
import com.fitness.dto.common.LeadResponse;
import com.fitness.model.ContactLead;
import com.fitness.service.common.LeadService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/leads")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class LeadController {

    private final LeadService leadService;

    //Khách hàng gửi form tư vấn từ Landing Page / Contact
    @PostMapping
    public ResponseEntity<LeadResponse> createLead(@Valid @RequestBody LeadRequest request) {
        LeadResponse response = leadService.createLead(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // Xem danh sách khách đăng ký (Dành cho Lễ tân / Admin)
    @GetMapping
    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    public ResponseEntity<List<ContactLead>> getAllLeads() {
        return ResponseEntity.ok(leadService.getAllLeads());
    }

    // Cập nhật trạng thái xử lý yêu cầu tư vấn (NEW -> CONTACTED -> CLOSED)
    @PutMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
    public ResponseEntity<ContactLead> updateLeadStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body
    ) {
        return ResponseEntity.ok(leadService.updateLeadStatus(id, body != null ? body.get("status") : null));
    }
}