package com.fitness.repository;

import com.fitness.model.ConsultationMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface ConsultationMessageRepository extends JpaRepository<ConsultationMessage, Long> {

    List<ConsultationMessage> findByClient_IdAndTrainer_IdOrderByCreatedAtAscIdAsc(Long clientId, Long trainerId);

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"client", "trainer"})
    List<ConsultationMessage> findByTrainer_IdOrderByCreatedAtDescIdDesc(Long trainerId);

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"client", "trainer"})
    List<ConsultationMessage> findByClient_IdOrderByCreatedAtDescIdDesc(Long clientId);

    // Đánh dấu đã đọc các tin nhắn do phía bên kia gửi trong cuộc hội thoại
    @Modifying
    @Query("UPDATE ConsultationMessage m SET m.readAt = :readAt " +
           "WHERE m.client.id = :clientId AND m.trainer.id = :trainerId " +
           "AND m.senderRole = :senderRole AND m.readAt IS NULL")
    int markReadFromSender(@Param("clientId") Long clientId,
                           @Param("trainerId") Long trainerId,
                           @Param("senderRole") String senderRole,
                           @Param("readAt") LocalDateTime readAt);
}
