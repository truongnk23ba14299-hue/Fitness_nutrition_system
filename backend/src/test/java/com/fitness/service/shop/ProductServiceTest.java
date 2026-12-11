package com.fitness.service.shop;

import com.fitness.exception.ResourceNotFoundException;
import com.fitness.dto.shop.ProductDetailResponse;
import com.fitness.dto.shop.ProductResponse;
import com.fitness.model.Product;
import com.fitness.repository.ProductRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock
    private ProductRepository productRepository;

    @InjectMocks
    private ProductService productService;

    private static Product product(long id, Product.ProductStatus status) {
        Product p = new Product();
        p.setId(id);
        p.setName("SP " + id);
        p.setCategory("SUPPLEMENT");
        p.setPrice(new BigDecimal("100000"));
        p.setStockQuantity(status == Product.ProductStatus.OUT_OF_STOCK ? 0 : 5);
        p.setProductStatus(status);
        return p;
    }

    @Test
    @DisplayName("PRD-01: getProductById id không tồn tại → 404")
    void getProductById_notFound_404() {
        when(productRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> productService.getProductById(999L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("Không tìm thấy sản phẩm với id: 999");
    }

    @Test
    @DisplayName("getProductById tồn tại → trả đúng sản phẩm")
    void getProductById_found_returnsDetail() {
        when(productRepository.findById(1L)).thenReturn(Optional.of(product(1L, Product.ProductStatus.ACTIVE)));

        ProductDetailResponse res = productService.getProductById(1L);

        assertThat(res.id()).isEqualTo(1L);
        assertThat(res.name()).isEqualTo("SP 1");
    }

    @Test
    @DisplayName("getAllProducts ẩn INACTIVE và DISCONTINUED, vẫn hiện OUT_OF_STOCK")
    void getAllProducts_hidesInactiveAndDiscontinued() {
        when(productRepository.findAll()).thenReturn(List.of(
                product(1L, Product.ProductStatus.ACTIVE),
                product(2L, Product.ProductStatus.OUT_OF_STOCK),
                product(3L, Product.ProductStatus.INACTIVE),
                product(4L, Product.ProductStatus.DISCONTINUED)));

        List<ProductResponse> res = productService.getAllProducts();

        assertThat(res).extracting(ProductResponse::id).containsExactly(1L, 2L);
    }
}
