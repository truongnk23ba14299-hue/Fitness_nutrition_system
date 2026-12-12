package com.fitness.service.common;

import com.fitness.exception.ResourceNotFoundException;
import com.fitness.dto.common.EquipmentRequest;
import com.fitness.dto.common.EquipmentDetailResponse;
import com.fitness.dto.common.EquipmentResponse;
import com.fitness.model.Equipment;
import com.fitness.repository.EquipmentRepository;
import com.fitness.repository.WorkoutPlanRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class EquipmentService {

    private final EquipmentRepository equipmentRepository;
    private final WorkoutPlanRepository workoutPlanRepository;

    // 1. Lấy danh sách tất cả máy tập (có hỗ trợ lọc theo nhóm cơ)
    public List<EquipmentResponse> getAllEquipments(String targetMuscle) {
        List<Equipment> list;
        if (targetMuscle != null && !targetMuscle.isBlank()) {
            list = equipmentRepository.findByTargetMuscleContainingIgnoreCase(targetMuscle.trim());
        } else {
            list = equipmentRepository.findAll();
        }

        return list.stream()
                .map(eq -> new EquipmentResponse(
                        eq.getId(),
                        eq.getName(),
                        eq.getBrand(),
                        eq.getImageUrl(),
                        eq.getVideoUrl(),
                        eq.getTargetMuscle(),
                        eq.getWorkoutGuide()
                ))
                .toList();
    }

    // 2. Xem chi tiết 1 máy tập kèm hướng dẫn bài tập theo ID
    public EquipmentDetailResponse getEquipmentById(Long id) {
        Equipment eq = equipmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thiết bị với ID: " + id));

        return new EquipmentDetailResponse(
                eq.getId(),
                eq.getName(),
                eq.getBrand(),
                eq.getImageUrl(),
                eq.getVideoUrl(),
                eq.getWorkoutGuide(),
                eq.getTargetMuscle(),
                eq.getCreatedAt()
        );
    }

    // 3. Admin: Thêm máy tập mới vào hệ thống
    @Transactional
    public EquipmentDetailResponse addEquipment(EquipmentRequest request) {
        Equipment equipment = Equipment.builder()
                .name(request.name().trim())
                .brand(request.brand())
                .imageUrl(request.imageUrl())
                .videoUrl(request.videoUrl())
                .workoutGuide(request.workoutGuide().trim())
                .targetMuscle(request.targetMuscle().trim())
                .build();

        Equipment saved = equipmentRepository.save(equipment);

        return new EquipmentDetailResponse(
                saved.getId(),
                saved.getName(),
                saved.getBrand(),
                saved.getImageUrl(),
                saved.getVideoUrl(),
                saved.getWorkoutGuide(),
                saved.getTargetMuscle(),
                saved.getCreatedAt()
        );
    }
    // API sửa máy tập
    @Transactional
    public EquipmentDetailResponse updateEquipment(Long id, EquipmentRequest request) {
        Equipment equipment = equipmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thiết bị với ID: " + id));
        equipment.setName(request.name().trim());
        equipment.setBrand(request.brand());
        equipment.setImageUrl(request.imageUrl());
        equipment.setVideoUrl(request.videoUrl());
        equipment.setWorkoutGuide(request.workoutGuide().trim());
        equipment.setTargetMuscle(request.targetMuscle().trim());
        Equipment updated = equipmentRepository.save(equipment);
        return mapToDetailResponse(updated);
    }

    // API Xóa máy tập
    @Transactional
    public void deleteEquipment(Long id) {
        if (!equipmentRepository.existsById(id)) {
            throw new ResourceNotFoundException("Không tìm thấy thiết bị với ID: " + id);
        }
        if (workoutPlanRepository.existsExerciseByEquipmentId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Không thể xóa máy tập đang được sử dụng trong giáo án tập luyện.");
        }
        equipmentRepository.deleteById(id);
    }
    private EquipmentDetailResponse mapToDetailResponse(Equipment eq) {
        return new EquipmentDetailResponse(
                eq.getId(),
                eq.getName(),
                eq.getBrand(),
                eq.getImageUrl(),
                eq.getVideoUrl(),
                eq.getWorkoutGuide(),
                eq.getTargetMuscle(),
                eq.getCreatedAt()
        );
    }
}