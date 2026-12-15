package com.fitness.repository;

import com.fitness.model.BodyRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface BodyRecordRepository extends JpaRepository<BodyRecord, Long> {

    // 1. InBody record history of a client (newest first)
    List<BodyRecord> findByUser_IdOrderByRecordDateDescIdDesc(Long userId);

    // 2. Find a record by ID and user ID (security: prevents viewing/deleting other users' records)
    Optional<BodyRecord> findByIdAndUser_Id(Long id, Long userId);

    // 3. Latest record of a client
    Optional<BodyRecord> findFirstByUser_IdOrderByRecordDateDescIdDesc(Long userId);

    // 4. Fetch all records of multiple clients in a single query (avoids N+1)
    List<BodyRecord> findByUser_IdInOrderByRecordDateDescIdDesc(Collection<Long> userIds);
}
