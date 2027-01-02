package com.fitness.controller.admin;

import com.fitness.dto.admin.SampleMenuRequest;
import com.fitness.dto.admin.UpdateSampleMenuStatusRequest;
import com.fitness.dto.nutrition.SampleMenuResponse;
import com.fitness.service.admin.AdminSampleMenuService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/sample-menus")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminSampleMenuController {

    private final AdminSampleMenuService adminSampleMenuService;

    @GetMapping
    public ResponseEntity<List<SampleMenuResponse>> getMenus() {
        return ResponseEntity.ok(adminSampleMenuService.getMenus());
    }

    @GetMapping("/{id}")
    public ResponseEntity<SampleMenuResponse> getMenu(@PathVariable Long id) {
        return ResponseEntity.ok(adminSampleMenuService.getMenu(id));
    }

    @PostMapping
    public ResponseEntity<SampleMenuResponse> createMenu(@Valid @RequestBody SampleMenuRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminSampleMenuService.create(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SampleMenuResponse> updateMenu(
            @PathVariable Long id, @Valid @RequestBody SampleMenuRequest request) {
        return ResponseEntity.ok(adminSampleMenuService.update(id, request));
    }

    // Publish (PUBLISHED) or take back to draft (DRAFT)
    @PutMapping("/{id}/status")
    public ResponseEntity<SampleMenuResponse> updateMenuStatus(
            @PathVariable Long id, @Valid @RequestBody UpdateSampleMenuStatusRequest request) {
        return ResponseEntity.ok(adminSampleMenuService.updateStatus(id, request.status()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteMenu(@PathVariable Long id) {
        adminSampleMenuService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
