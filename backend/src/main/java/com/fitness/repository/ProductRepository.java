package com.fitness.repository;

import com.fitness.model.Product;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ProductRepository extends JpaRepository<Product, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.id in :ids order by p.id")
    List<Product> findAllByIdForUpdate(@Param("ids") Collection<Long> ids);

    // Khóa 1 sản phẩm khi nhập kho: không ghi đè tồn kho của đơn hàng / lần nhập khác chạy song song
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.id = :id")
    Optional<Product> findByIdForUpdate(@Param("id") Long id);

    // Khóa các sản phẩm của 1 đơn trước khi hoàn kho (cùng thứ tự id với findAllByIdForUpdate → không deadlock).
    // Phải gọi TRƯỚC khi chạm vào order.getItems() để Hibernate nạp sản phẩm với giá trị mới nhất.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.id in " +
           "(select oi.product.id from OrderItem oi where oi.order.id = :orderId) order by p.id")
    List<Product> findAllByOrderIdForUpdate(@Param("orderId") Long orderId);
}
