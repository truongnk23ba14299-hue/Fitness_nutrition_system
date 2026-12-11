package com.fitness.service.admin;

import com.fitness.exception.ResourceNotFoundException;
import com.fitness.dto.admin.AdminProductResponse;
import com.fitness.dto.shop.ProductRequest;
import com.fitness.model.Product;
import com.fitness.repository.OrderRepository;
import com.fitness.repository.ProductRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminProductServiceTest {

    @Mock private ProductRepository productRepository;
    @Mock private OrderRepository orderRepository;

    @InjectMocks
    private AdminProductService adminProductService;

    // ---------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------
    private static ProductRequest request(int stock) {
        return new ProductRequest("  Whey Gold  ", "Mô tả", "  SUPPLEMENT  ", "ON",
                new BigDecimal("1500000"), stock, null, new BigDecimal("2.27"));
    }

    private static Product existing(int stock, Product.ProductStatus status) {
        Product p = new Product();
        p.setId(7L);
        p.setName("Whey Gold");
        p.setCategory("SUPPLEMENT");
        p.setPrice(new BigDecimal("1500000"));
        p.setStockQuantity(stock);
        p.setProductStatus(status);
        return p;
    }

    /** save() trả lại chính object, bắt lại để kiểm tra những gì được lưu */
    private Product captureSaved() {
        ArgumentCaptor<Product> captor = ArgumentCaptor.forClass(Product.class);
        verify(productRepository).save(captor.capture());
        return captor.getValue();
    }

    // ===============================================================
    // create
    // ===============================================================
    @Nested
    @DisplayName("create")
    class Create {

        @Test
        @DisplayName("APR-01: stock=5 → ACTIVE, tên/danh mục được trim")
        void create_valid_statusActiveWhenStock() {
            when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

            adminProductService.create(request(5));

            Product saved = captureSaved();
            assertThat(saved.getProductStatus()).isEqualTo(Product.ProductStatus.ACTIVE);
            assertThat(saved.getStockQuantity()).isEqualTo(5);
            assertThat(saved.getName()).isEqualTo("Whey Gold");
            assertThat(saved.getCategory()).isEqualTo("SUPPLEMENT");
            assertThat(saved.getCreatedAt()).isNotNull();
        }

        @Test
        @DisplayName("APR-02: stock=0 → OUT_OF_STOCK")
        void create_zeroStock_statusOutOfStock() {
            when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

            adminProductService.create(request(0));

            assertThat(captureSaved().getProductStatus()).isEqualTo(Product.ProductStatus.OUT_OF_STOCK);
        }
    }

    // ===============================================================
    // addStock
    // ===============================================================
    @Nested
    @DisplayName("addStock")
    class AddStock {

        @Test
        @DisplayName("APR-03: stock=0 (OUT_OF_STOCK), nhập 10 → stock=10, ACTIVE")
        void addStock_fromOutOfStock_becomesActive() {
            Product p = existing(0, Product.ProductStatus.OUT_OF_STOCK);
            when(productRepository.findByIdForUpdate(7L)).thenReturn(Optional.of(p));

            AdminProductResponse res = adminProductService.addStock(7L, 10);

            assertThat(res.stockQuantity()).isEqualTo(10);
            assertThat(res.status()).isEqualTo(Product.ProductStatus.ACTIVE);
        }

        @Test
        @DisplayName("APR-03b: đang ACTIVE stock=4, nhập 6 → cộng dồn 10")
        void addStock_active_accumulates() {
            Product p = existing(4, Product.ProductStatus.ACTIVE);
            when(productRepository.findByIdForUpdate(7L)).thenReturn(Optional.of(p));

            assertThat(adminProductService.addStock(7L, 6).stockQuantity()).isEqualTo(10);
        }

        @Test
        @DisplayName("APR-03c: sản phẩm INACTIVE (đã ẩn) nhập kho → vẫn INACTIVE, không tự mở bán")
        void addStock_inactive_staysInactive() {
            Product p = existing(0, Product.ProductStatus.INACTIVE);
            when(productRepository.findByIdForUpdate(7L)).thenReturn(Optional.of(p));

            AdminProductResponse res = adminProductService.addStock(7L, 10);

            assertThat(res.stockQuantity()).isEqualTo(10);
            assertThat(res.status()).isEqualTo(Product.ProductStatus.INACTIVE);
        }

        @ParameterizedTest(name = "APR-04: nhập {0} → 400")
        @ValueSource(ints = {0, -5})
        @DisplayName("APR-04: số lượng nhập ≤ 0 → IllegalArgumentException (400), stock không đổi")
        void addStock_nonPositive_rejected(int qty) {
            Product p = existing(8, Product.ProductStatus.ACTIVE);
            when(productRepository.findByIdForUpdate(7L)).thenReturn(Optional.of(p));

            assertThatThrownBy(() -> adminProductService.addStock(7L, qty))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("qty must be greater than 0");
            assertThat(p.getStockQuantity()).isEqualTo(8);
        }

        @Test
        @DisplayName("APR-05 (unit): nhập kho phải đọc sản phẩm bằng khóa dòng, không dùng findById")
        void addStock_usesRowLock() {
            when(productRepository.findByIdForUpdate(7L))
                    .thenReturn(Optional.of(existing(1, Product.ProductStatus.ACTIVE)));

            adminProductService.addStock(7L, 1);

            verify(productRepository).findByIdForUpdate(7L);
            verify(productRepository, never()).findById(anyLong());
        }

        @Test
        @DisplayName("Sản phẩm không tồn tại → 404")
        void addStock_notFound_404() {
            when(productRepository.findByIdForUpdate(99L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> adminProductService.addStock(99L, 5))
                    .isInstanceOf(ResourceNotFoundException.class);
        }
    }

    // ===============================================================
    // update / delete
    // ===============================================================
    @Nested
    @DisplayName("update & delete")
    class UpdateDelete {

        @Test
        @DisplayName("update stock về 0 → OUT_OF_STOCK")
        void update_stockZero_outOfStock() {
            when(productRepository.findById(7L)).thenReturn(Optional.of(existing(5, Product.ProductStatus.ACTIVE)));
            when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

            assertThat(adminProductService.update(7L, request(0)).status())
                    .isEqualTo(Product.ProductStatus.OUT_OF_STOCK);
        }

        @Test
        @DisplayName("update từ OUT_OF_STOCK lên stock > 0 → ACTIVE")
        void update_fromOutOfStock_active() {
            when(productRepository.findById(7L)).thenReturn(Optional.of(existing(0, Product.ProductStatus.OUT_OF_STOCK)));
            when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

            assertThat(adminProductService.update(7L, request(3)).status())
                    .isEqualTo(Product.ProductStatus.ACTIVE);
        }

        @Test
        @DisplayName("delete sản phẩm đã có đơn hàng → 409, không xóa")
        void delete_hasOrders_409() {
            when(productRepository.findById(7L)).thenReturn(Optional.of(existing(5, Product.ProductStatus.ACTIVE)));
            when(orderRepository.existsOrderItemByProductId(7L)).thenReturn(true);

            assertThatThrownBy(() -> adminProductService.delete(7L))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                            .isEqualTo(HttpStatus.CONFLICT));
            verify(productRepository, never()).deleteById(any());
        }

        @Test
        @DisplayName("delete sản phẩm chưa có đơn → xóa")
        void delete_noOrders_deleted() {
            when(productRepository.findById(7L)).thenReturn(Optional.of(existing(5, Product.ProductStatus.ACTIVE)));
            when(orderRepository.existsOrderItemByProductId(7L)).thenReturn(false);

            adminProductService.delete(7L);

            verify(productRepository).deleteById(7L);
        }

        @Test
        @DisplayName("getProductById không tồn tại → 404")
        void getProductById_notFound_404() {
            when(productRepository.findById(99L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> adminProductService.getProductById(99L))
                    .isInstanceOf(ResourceNotFoundException.class)
                    .hasMessageContaining("99");
        }
    }
}
