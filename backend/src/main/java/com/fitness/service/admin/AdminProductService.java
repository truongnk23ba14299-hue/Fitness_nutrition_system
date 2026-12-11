package com.fitness.service.admin;
import com.fitness.dto.admin.AdminProductResponse;
import com.fitness.dto.shop.ProductResponse;
import com.fitness.dto.shop.ProductRequest;
import com.fitness.repository.OrderRepository;
import com.fitness.repository.ProductRepository;
import com.fitness.model.Product;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.fitness.exception.ResourceNotFoundException;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminProductService {
    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;

    @Transactional(readOnly = true)
    public List<AdminProductResponse> getAllProducts() {
        return productRepository.findAll()
                .stream()
                .map(AdminProductResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminProductResponse getProductById(Long id) {
        Product product =  productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " +id));
        return AdminProductResponse.fromEntity(product);
    }

    @Transactional
    public ProductResponse create(@Valid ProductRequest req) {
        Product product = new Product();
        applyRequest(product, req);
        product.setProductStatus(req.stockQuantity() != null && req.stockQuantity() > 0
                ? Product.ProductStatus.ACTIVE
                : Product.ProductStatus.OUT_OF_STOCK);
        product.setCreatedAt(LocalDateTime.now());
        product.setUpdatedAt(LocalDateTime.now());

        return ProductResponse.fromEntity(productRepository.save(product));
    }

    @Transactional
    public AdminProductResponse update(Long id, ProductRequest req) {
        Product product = findOrThrow(id);
        applyRequest(product, req);
        if (req.stockQuantity() != null) {
            if (req.stockQuantity() == 0) {
                product.setProductStatus(Product.ProductStatus.OUT_OF_STOCK);
            } else if (product.getProductStatus() == null || product.getProductStatus() == Product.ProductStatus.OUT_OF_STOCK) {
                product.setProductStatus(Product.ProductStatus.ACTIVE);
            }
        }
        product.setUpdatedAt(LocalDateTime.now());
        // Minh Quang: API admin trả đủ thông tin dạng admin (tồn kho, trạng thái, thời gian)
        return AdminProductResponse.fromEntity(productRepository.save(product));
    }
    
        @Transactional
    public AdminProductResponse updateStatus(Long id, String rawStatus) {
        Product product = findOrThrow(id);
        if (rawStatus == null || rawStatus.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái không được để trống");
        }
        Product.ProductStatus target;
        try {
            target = Product.ProductStatus.valueOf(rawStatus.trim().toUpperCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái sản phẩm không hợp lệ");
        }
        if (target == Product.ProductStatus.ACTIVE
                && (product.getStockQuantity() == null || product.getStockQuantity() <= 0)) {
            target = Product.ProductStatus.OUT_OF_STOCK;
        }
        product.setProductStatus(target);
        product.setUpdatedAt(LocalDateTime.now());
        return AdminProductResponse.fromEntity(productRepository.save(product));
    }
    
    @Transactional
    public void delete(Long id){
        Product product = findOrThrow(id);
        if (orderRepository.existsOrderItemByProductId(product.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Không thể xóa sản phẩm đã có đơn hàng phát sinh. Vui lòng cập nhật tồn kho về 0 hoặc ẩn sản phẩm.");
        }
        productRepository.deleteById(product.getId());
    }

    // ==== Minh Quang: Nhập thêm số lượng tồn kho (stockQuantity) khi có đợt hàng mới ====
    // Dùng domain method increaseStock() của Product (phần của tuantinhte17-droid) để không lặp logic:
    // qty > 0, cộng dồn, tự chuyển OUT_OF_STOCK -> ACTIVE khi có hàng
    @Transactional
    public AdminProductResponse addStock(Long id, Integer additionalStock) {
        // Khóa dòng sản phẩm (SELECT ... FOR UPDATE) để cộng trên giá trị tồn kho mới nhất
        Product product = productRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ko tìm thấy sản phẩm vs id: " + id));
        product.increaseStock(additionalStock);
        return AdminProductResponse.fromEntity(product);
    }

    private Product findOrThrow(Long id){
        return productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ko tìm thấy sản phẩm vs id: " +id));
    }

    private void applyRequest(Product product, @Valid ProductRequest req) {
        product.setName(req.name().trim());
        product.setDescription(req.description());
        product.setCategory(req.category().trim());
        product.setBrand(req.brand());
        product.setPrice(req.price());
        product.setStockQuantity(req.stockQuantity());
        product.setImageUrl(req.imageUrl());
        product.setWeightKg(req.weightKg());
    }

}
