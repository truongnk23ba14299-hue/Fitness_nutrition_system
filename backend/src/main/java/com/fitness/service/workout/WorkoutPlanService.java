package com.fitness.service.workout;

import com.fitness.dto.workout.*;
import com.fitness.model.*;
import com.fitness.repository.*;
import com.fitness.service.booking.TrainerRelationshipService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@Service
@RequiredArgsConstructor
public class WorkoutPlanService {

    private static final Set<String> ALLOWED_STATUSES = Set.of("ACTIVE", "DRAFT", "ARCHIVED");

    private final WorkoutPlanRepository workoutPlanRepository;
    private final UserRepository userRepository;
    private final TrainerRepository trainerRepository;
    private final EquipmentRepository equipmentRepository;
    private final TrainerRelationshipService trainerRelationshipService;
    private final NotificationRepository notificationRepository;

    // ==================== HỌC VIÊN ====================

    // GET /api/workout-plans/my — plans assigned by trainers (drafts excluded), newest first
    @Transactional(readOnly = true)
    public List<WorkoutPlanResponse> getMyPlans(String email) {
        User user = getUser(email);
        return workoutPlanRepository.findByClient_IdOrderByCreatedAtDescIdDesc(user.getId())
                .stream()
                .filter(p -> !"DRAFT".equalsIgnoreCase(p.getStatus()))
                .map(this::toResponse)
                .toList();
    }

    // GET /api/workout-plans/{id} — only the owning client or the plan's trainer may view it
    @Transactional(readOnly = true)
    public WorkoutPlanResponse getPlanById(String email, Long planId) {
        User currentUser = getUser(email);
        WorkoutPlan plan = workoutPlanRepository.findById(planId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workout plan not found: #" + planId));

        boolean isClientOwner = plan.getClient() != null && plan.getClient().getId().equals(currentUser.getId());
        boolean isAssignedTrainer = plan.getTrainer() != null
                && plan.getTrainer().getUser() != null
                && plan.getTrainer().getUser().getId().equals(currentUser.getId());

        if (!isClientOwner && !isAssignedTrainer && !isAdminRole(currentUser.getRole())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to view this workout plan");
        }
        if (isClientOwner && "DRAFT".equalsIgnoreCase(plan.getStatus())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Workout plan not found: #" + planId);
        }
        return toResponse(plan);
    }

    // ==================== HUẤN LUYỆN VIÊN ====================

    // GET /api/trainer/workout-plans?clientId= — plans the current trainer has created for a client
    @Transactional(readOnly = true)
    public List<WorkoutPlanResponse> getPlansForClient(String trainerEmail, Long clientId) {
        User trainerUser = getUser(trainerEmail);
        String role = trainerUser.getRole() == null ? "" : trainerUser.getRole().trim().toUpperCase(Locale.ROOT);
        if (!role.equals("TRAINER") && !role.equals("ROLE_TRAINER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only trainers can view client workout plans");
        }
        Optional<Trainer> trainerOpt = trainerRepository.findByUser_Id(trainerUser.getId());
        if (trainerOpt.isEmpty()) {
            return List.of();
        }
        Trainer trainer = trainerOpt.get();
        requireManagedClient(trainer, clientId);
        return workoutPlanRepository
                .findByClient_IdAndTrainer_IdOrderByCreatedAtDescIdDesc(clientId, trainer.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // POST /api/trainer/workout-plans — trainer creates a plan for one of their clients
    @Transactional
    public WorkoutPlanResponse createPlan(String trainerEmail, WorkoutPlanRequest request) {
        Trainer trainer = requireTrainer(getUser(trainerEmail));
        User client = userRepository.findById(request.getClientId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Client not found with id = " + request.getClientId()));
        requireManagedClient(trainer, client.getId());
        validateRequest(request);

        String status = normalizeStatus(request.getStatus());
        if ("ACTIVE".equals(status)) {
            archiveOtherActivePlans(client.getId(), trainer.getId(), null);
        }

        WorkoutPlan plan = WorkoutPlan.builder()
                .client(client)
                .trainer(trainer)
                .title(request.getTitle().trim())
                .goal(trimToNull(request.getGoal()))
                .status(status)
                .startDate(request.getStartDate())
                .endDate(request.getEndDate())
                .build();

        attachDaysAndExercises(plan, request.getDays());
        WorkoutPlan saved = workoutPlanRepository.save(plan);
        if ("ACTIVE".equals(status)) {
            notifyClient(saved, "New workout plan",
                    "Trainer " + trainer.getFullName() + " has assigned you the workout plan \"" + saved.getTitle() + "\".");
        }
        return toResponse(saved);
    }

    // PUT /api/trainer/workout-plans/{id} — trainer edits a plan they created (ADMIN can edit any plan)
    @Transactional
    public WorkoutPlanResponse updatePlan(String trainerEmail, Long planId, WorkoutPlanRequest request) {
        User currentUser = getUser(trainerEmail);

        WorkoutPlan plan = workoutPlanRepository.findById(planId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workout plan not found: #" + planId));

        boolean isAdmin = isAdminRole(currentUser.getRole());
        Trainer trainer = null;
        if (!isAdmin) {
            trainer = requireTrainer(currentUser);
            if (plan.getTrainer() == null || !plan.getTrainer().getId().equals(trainer.getId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only edit workout plans you created");
            }
        }

        validateRequest(request);

        // Changing client: the new client must also be assigned to this trainer
        if (request.getClientId() != null && !request.getClientId().equals(plan.getClient().getId())) {
            User newClient = userRepository.findById(request.getClientId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Client not found with id = " + request.getClientId()));
            if (trainer != null) requireManagedClient(trainer, newClient.getId());
            plan.setClient(newClient);
        }

        String previousStatus = plan.getStatus();
        if (request.getStatus() != null && !request.getStatus().isBlank()) {
            plan.setStatus(normalizeStatus(request.getStatus()));
        }
        if ("ACTIVE".equals(plan.getStatus()) && plan.getTrainer() != null) {
            archiveOtherActivePlans(plan.getClient().getId(), plan.getTrainer().getId(), plan.getId());
        }

        plan.setTitle(request.getTitle().trim());
        plan.setGoal(trimToNull(request.getGoal()));
        plan.setStartDate(request.getStartDate());
        plan.setEndDate(request.getEndDate());

        plan.getDays().clear();
        workoutPlanRepository.flush();
        attachDaysAndExercises(plan, request.getDays());

        WorkoutPlan saved = workoutPlanRepository.save(plan);
        if ("ACTIVE".equals(saved.getStatus())) {
            boolean newlyActive = !"ACTIVE".equals(previousStatus);
            notifyClient(saved,
                    newlyActive ? "New workout plan" : "Workout plan updated",
                    (saved.getTrainer() != null ? "Trainer " + saved.getTrainer().getFullName() : "FitLife")
                            + (newlyActive ? " has assigned you the workout plan \"" : " has updated the workout plan \"")
                            + saved.getTitle() + "\".");
        }
        return toResponse(saved);
    }

    // ==================== HELPER ====================

    private void validateRequest(WorkoutPlanRequest request) {
        if (request.getStartDate() != null && request.getEndDate() != null
                && request.getEndDate().isBefore(request.getStartDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "End date cannot be before start date");
        }
        if (request.getTitle() == null || request.getTitle().trim().length() > 150) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Workout plan title must be at most 150 characters");
        }
        if (request.getGoal() != null && request.getGoal().trim().length() > 50) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Goal must be at most 50 characters");
        }
        if (request.getDays() == null || request.getDays().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A workout plan needs at least 1 training day");
        }
        Set<Integer> seenDays = new HashSet<>();
        for (WorkoutPlanDayRequest dayReq : request.getDays()) {
            if (dayReq.getDayIndex() != null && !seenDays.add(dayReq.getDayIndex())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate training day: day index " + dayReq.getDayIndex());
            }
            if (dayReq.getTitle() != null && dayReq.getTitle().length() > 100) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Session title must be at most 100 characters");
            }
            if (dayReq.getFocus() != null && dayReq.getFocus().length() > 100) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Focus muscle group must be at most 100 characters");
            }
        }
    }

    // Each client has only 1 ACTIVE plan per trainer: older ACTIVE plans are moved to ARCHIVED
    private void archiveOtherActivePlans(Long clientId, Long trainerId, Long keepPlanId) {
        workoutPlanRepository.findByClient_IdAndTrainer_IdOrderByCreatedAtDescIdDesc(clientId, trainerId)
                .stream()
                .filter(p -> "ACTIVE".equalsIgnoreCase(p.getStatus()))
                .filter(p -> keepPlanId == null || !keepPlanId.equals(p.getId()))
                .forEach(p -> p.setStatus("ARCHIVED"));
    }

    private void notifyClient(WorkoutPlan plan, String title, String message) {
        if (plan.getClient() == null) return;
        notificationRepository.save(Notification.builder()
                .user(plan.getClient())
                .type("SYSTEM")
                .title(title)
                .message(message)
                .link("/client/workout-plan")
                .build());
    }

    private Trainer requireTrainer(User user) {
        String role = user.getRole() == null ? "" : user.getRole().trim().toUpperCase(Locale.ROOT);
        if (!role.equals("TRAINER") && !role.equals("ROLE_TRAINER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only trainers can create workout plans");
        }
        return trainerRepository.findByUser_Id(user.getId())
                .orElseGet(() -> trainerRepository.save(
                        Trainer.builder()
                                .user(user)
                                .fullName(user.getFullName())
                                .experienceYears(0)
                                .specialty("General")
                                .build()
                ));
    }

    private void requireManagedClient(Trainer trainer, Long clientId) {
        if (clientId == null || !trainerRelationshipService.isManagedClient(trainer.getId(), clientId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This client is not assigned to you");
        }
    }

    private boolean isAdminRole(String role) {
        if (role == null) return false;
        String normalized = role.trim().toUpperCase(Locale.ROOT);
        return "ADMIN".equals(normalized) || "ROLE_ADMIN".equals(normalized);
    }

    private void attachDaysAndExercises(WorkoutPlan plan, List<WorkoutPlanDayRequest> dayRequests) {
        if (dayRequests == null) return;
        for (WorkoutPlanDayRequest dayReq : dayRequests) {
            WorkoutPlanDay day = WorkoutPlanDay.builder()
                    .workoutPlan(plan)
                    .dayIndex(dayReq.getDayIndex())
                    .title(trimToNull(dayReq.getTitle()))
                    .focus(trimToNull(dayReq.getFocus()))
                    .build();

            List<WorkoutPlanExercise> exerciseEntities = new ArrayList<>();
            if (dayReq.getExercises() != null) {
                int defaultOrder = 0;
                for (WorkoutPlanExerciseRequest exReq : dayReq.getExercises()) {
                    Equipment equipment = null;
                    if (exReq.getEquipmentId() != null) {
                        equipment = equipmentRepository.findById(exReq.getEquipmentId())
                                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                                        "Equipment not found with id = " + exReq.getEquipmentId()));
                    }
                    exerciseEntities.add(WorkoutPlanExercise.builder()
                            .workoutPlanDay(day)
                            .equipment(equipment)
                            .exerciseName(exReq.getExerciseName().trim())
                            .sets(exReq.getSets())
                            .reps(exReq.getReps().trim())
                            .restSeconds(exReq.getRestSeconds())
                            .note(trimToNull(exReq.getNote()))
                            .sortOrder(exReq.getSortOrder() != null ? exReq.getSortOrder() : defaultOrder)
                            .build());
                    defaultOrder++;
                }
            }
            day.setExercises(exerciseEntities);
            plan.getDays().add(day);
        }
    }

    private static String normalizeStatus(String status) {
        if (status == null || status.isBlank()) return "ACTIVE";
        String s = status.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_STATUSES.contains(s)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Invalid status: " + status + " (only ACTIVE, DRAFT, ARCHIVED are allowed)");
        }
        return s;
    }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String v = value.trim();
        return v.isEmpty() ? null : v;
    }

    private User getUser(String email) {
        return userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unable to identify the user"));
    }

    private WorkoutPlanResponse toResponse(WorkoutPlan plan) {
        List<WorkoutPlanDayResponse> dayResponses = plan.getDays() == null ? List.of() :
                plan.getDays().stream()
                        .sorted(Comparator.comparing(WorkoutPlanDay::getDayIndex, Comparator.nullsLast(Comparator.naturalOrder())))
                        .map(day -> {
                            List<WorkoutPlanExerciseResponse> exResponses = day.getExercises() == null ? List.of() :
                                    day.getExercises().stream()
                                            .sorted(Comparator.comparing(WorkoutPlanExercise::getSortOrder, Comparator.nullsLast(Comparator.naturalOrder()))
                                                    .thenComparing(WorkoutPlanExercise::getId, Comparator.nullsLast(Comparator.naturalOrder())))
                                            .map(ex -> WorkoutPlanExerciseResponse.builder()
                                                    .id(ex.getId())
                                                    .equipmentId(ex.getEquipment() != null ? ex.getEquipment().getId() : null)
                                                    .equipmentName(ex.getEquipment() != null ? ex.getEquipment().getName() : null)
                                                    .exerciseName(ex.getExerciseName())
                                                    .sets(ex.getSets())
                                                    .reps(ex.getReps())
                                                    .restSeconds(ex.getRestSeconds())
                                                    .note(ex.getNote())
                                                    .sortOrder(ex.getSortOrder())
                                                    .build())
                                            .toList();

                            return WorkoutPlanDayResponse.builder()
                                    .id(day.getId())
                                    .dayIndex(day.getDayIndex())
                                    .title(day.getTitle())
                                    .focus(day.getFocus())
                                    .exercises(exResponses)
                                    .build();
                        })
                        .toList();

        return WorkoutPlanResponse.builder()
                .id(plan.getId())
                .clientId(plan.getClient() != null ? plan.getClient().getId() : null)
                .clientName(plan.getClient() != null ? plan.getClient().getFullName() : null)
                .trainerId(plan.getTrainer() != null ? plan.getTrainer().getId() : null)
                .trainerName(plan.getTrainer() != null ? plan.getTrainer().getFullName() : null)
                .title(plan.getTitle())
                .goal(plan.getGoal())
                .status(plan.getStatus())
                .startDate(plan.getStartDate())
                .endDate(plan.getEndDate())
                .createdAt(plan.getCreatedAt())
                .days(dayResponses)
                .build();
    }
}
