package com.fitness.repository;

import com.fitness.model.Trainer;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TrainerRepository extends JpaRepository<Trainer, Long> {

    // Khóa bi quan dòng Trainer để tránh race condition khi nhiều học viên đặt chỗ cuối cùng song song
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM Trainer t WHERE t.id = :id")
    Optional<Trainer> findByIdForUpdate(@Param("id") Long id);

    /**
     * Lấy danh sách các huấn luyện viên đang hoạt động
     */
    List<Trainer> findByIsActiveTrue();

    java.util.Optional<Trainer> findByUser_Id(Long userId);

    /**
     * Lọc danh sách huấn luyện viên theo chuyên môn (specialty)
     */
    List<Trainer> findBySpecialtyContainingIgnoreCase(String specialty);

    /**
     * Lọc danh sách huấn luyện viên đang hoạt động theo chuyên môn
     */
    List<Trainer> findBySpecialtyContainingIgnoreCaseAndIsActiveTrue(String specialty);

    //Tìm kiếm theo từ khóa (Tên hoặc Chuyên môn) và lọc trạng thái
    @Query("SELECT t FROM Trainer t WHERE " +
           "(:keyword IS NULL OR :keyword = '' OR " +
           "LOWER(t.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(t.specialty) LIKE LOWER(CONCAT('%', :keyword, '%'))) AND " +
           "(:isActive IS NULL OR t.isActive = :isActive) " +
           "ORDER BY t.id DESC")
    List<Trainer> searchTrainersForAdmin(
            @Param("keyword") String keyword,
            @Param("isActive") Boolean isActive
    );
}
