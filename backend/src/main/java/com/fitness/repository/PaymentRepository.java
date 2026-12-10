package com.fitness.repository;

import com.fitness.model.Payment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {

    Optional<Payment> findByPaymentCode(String paymentCode);

    // Khóa dòng payment khi xử lý webhook / hủy / hết hạn để tránh 2 luồng cùng thấy PENDING
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("SELECT p FROM Payment p WHERE p.paymentCode = :code")
    Optional<Payment> findByPaymentCodeForUpdate(@org.springframework.data.repository.query.Param("code") String code);

    Optional<Payment> findByGatewayTransactionId(String gatewayTransactionId);

    Optional<Payment> findTopByRefTypeAndRefIdOrderByCreatedAtDesc(String refType, Long refId);

    // Lấy payment của nhiều đơn trong 1 truy vấn (tránh N+1 khi liệt kê đơn hàng)
    List<Payment> findByRefTypeAndRefIdIn(String refType, java.util.Collection<Long> refIds);

    List<Payment> findByRefTypeInAndRefIdIn(java.util.Collection<String> refTypes, java.util.Collection<Long> refIds);

    List<Payment> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Payment> findByStatusAndExpiresAtBefore(String status, LocalDateTime now);

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"user"})
    List<Payment> findAllByOrderByCreatedAtDesc();
}