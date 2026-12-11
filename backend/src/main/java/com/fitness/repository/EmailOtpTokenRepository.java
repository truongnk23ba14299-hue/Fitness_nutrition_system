package com.fitness.repository;

import com.fitness.model.EmailOtpPurpose;
import com.fitness.model.EmailOtpToken;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface EmailOtpTokenRepository extends JpaRepository<EmailOtpToken, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM EmailOtpToken t " +
           "WHERE LOWER(t.email) = LOWER(:email) AND t.purpose = :purpose AND t.consumedAt IS NULL " +
           "ORDER BY t.createdAt DESC")
    List<EmailOtpToken> findActiveForUpdate(@Param("email") String email,
                                            @Param("purpose") EmailOtpPurpose purpose);

    Optional<EmailOtpToken> findFirstByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(
            String email, EmailOtpPurpose purpose);

    List<EmailOtpToken> findByEmailIgnoreCaseAndPurposeAndConsumedAtIsNull(
            String email, EmailOtpPurpose purpose);

    long countByEmailIgnoreCaseAndPurposeAndCreatedAtAfter(
            String email, EmailOtpPurpose purpose, LocalDateTime since);

    void deleteByExpiresAtBefore(LocalDateTime cutoff);
}
