package com.fitness.service.trainer;

import com.fitness.dto.trainer.TrainerProfileResponse;
import com.fitness.dto.trainer.TrainerProfileUpdateRequest;
import com.fitness.model.Trainer;
import com.fitness.model.User;
import com.fitness.repository.TrainerRepository;
import com.fitness.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class TrainerProfileService {

    private final TrainerRepository trainerRepository;
    private final UserRepository userRepository;

    // 1. GET /api/trainer/profile: Retrieve personal Bio information upon login
    @Transactional(readOnly = true)
    public TrainerProfileResponse getMyProfile(String email) {
        Trainer trainer = currentTrainer(email);
        return TrainerProfileResponse.fromEntity(trainer);
    }

    // 2. PUT /api/trainer/profile: Trainer updates their own Bio and personal experience
    @Transactional
    public TrainerProfileResponse updateMyProfile(String email, TrainerProfileUpdateRequest request) {
        Trainer trainer = currentTrainer(email);

        if (request.bio() != null) {
            String bio = request.bio().trim();
            trainer.setBio(bio.isEmpty() ? null : bio);
        }
        if (request.experienceYears() != null) {
            trainer.setExperienceYears(request.experienceYears());
        }

        Trainer updated = trainerRepository.save(trainer);
        return TrainerProfileResponse.fromEntity(updated);
    }

    // Helper: Identify the trainer profile linked to the currently logged-in account
    private Trainer currentTrainer(String email) {
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "You are not logged in");
        }
        User user = userRepository.findByLoginId(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User account not found!"));
        return trainerRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Account is not linked to a trainer profile!"));
    }
}