package com.fitness.repository;

import com.fitness.model.BankTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface BankTransactionRepository extends JpaRepository<BankTransaction, Long> {

    Optional<BankTransaction> findByGatewayTransactionId(String gatewayTransactionId);

    List<BankTransaction> findAllByOrderByCreatedAtDescIdDesc();

    List<BankTransaction> findByStatusInOrderByCreatedAtDescIdDesc(Collection<String> statuses);

    long countByStatusIn(Collection<String> statuses);
}
