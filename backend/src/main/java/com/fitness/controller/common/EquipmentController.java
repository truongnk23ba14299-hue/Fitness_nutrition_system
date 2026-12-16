package com.fitness.controller.common;

import com.fitness.dto.common.EquipmentRequest;
import com.fitness.dto.common.EquipmentDetailResponse;
import com.fitness.dto.common.EquipmentResponse;
import com.fitness.service.common.EquipmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/equipments")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class EquipmentController {

    private final EquipmentService equipmentService;

    // 1. GET /api/equipments: List equipment (optional filter: ?targetMuscle=Chest)
    @GetMapping
    public ResponseEntity<List<EquipmentResponse>> getAllEquipments(
            @RequestParam(required = false) String targetMuscle) {
        return ResponseEntity.ok(equipmentService.getAllEquipments(targetMuscle));
    }

    // 2. GET /api/equipments/{id}: Get equipment details and how to use it
    @GetMapping("/{id}")
    public ResponseEntity<EquipmentDetailResponse> getEquipmentById(@PathVariable Long id) {
        return ResponseEntity.ok(equipmentService.getEquipmentById(id));
    }

    // 3. POST /api/equipments: Add new equipment to the gym
    @PostMapping
    public ResponseEntity<EquipmentDetailResponse> addEquipment(
            @Valid @RequestBody EquipmentRequest request) {
        EquipmentDetailResponse response = equipmentService.addEquipment(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // 4. PUT /api/equipments/{id}: Update equipment information
    @PutMapping("/{id}")
    public ResponseEntity<EquipmentDetailResponse> updateEquipment(
            @PathVariable Long id,
            @Valid @RequestBody EquipmentRequest request) {
        EquipmentDetailResponse response = equipmentService.updateEquipment(id, request);
        return ResponseEntity.ok(response);
    }

    // 5. DELETE /api/equipments/{id}: Remove equipment from the gym
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteEquipment(@PathVariable Long id) {
        equipmentService.deleteEquipment(id);
        return ResponseEntity.noContent().build();
    }
}