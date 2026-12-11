package com.fitness.service.shop;
import com.fitness.exception.ResourceNotFoundException;
import com.fitness.dto.shop.ProductResponse;
import com.fitness.dto.shop.ProductDetailResponse;
import com.fitness.model.Product;
import com.fitness.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ProductService {
    private final ProductRepository productRepository;

    public List<ProductResponse> getAllProducts(){
        List<Product> products = productRepository.findAll();
        return products.stream()
                .filter(p -> p.getProductStatus() != Product.ProductStatus.INACTIVE
                        && p.getProductStatus() != Product.ProductStatus.DISCONTINUED)
                .map(ProductResponse::fromEntity)
                .toList();
    }

    public ProductDetailResponse getProductById(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm với id: " + id));
        return ProductDetailResponse.fromEntity(product);
    }

}



