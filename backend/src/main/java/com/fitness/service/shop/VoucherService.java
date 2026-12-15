package com.fitness.service.shop;

import com.fitness.dto.shop.ValidateVoucherRequest;
import com.fitness.dto.shop.ValidateVoucherResponse;
import com.fitness.dto.shop.VoucherResponse;
import com.fitness.model.Voucher;
import com.fitness.repository.VoucherRepository;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class VoucherService {

    private final VoucherRepository voucherRepository;

    /**
     * 1. Get available vouchers (active and within validity window) by scope.
     */
    @Transactional(readOnly = true)
    public List<VoucherResponse> getAvailableVouchers(String scope) {
        String normalizedScope = (scope != null && !scope.isBlank()) ? scope.trim().toUpperCase() : "ALL";
        LocalDateTime now = LocalDateTime.now();

        List<Voucher> vouchers = voucherRepository.findAvailableVouchers(normalizedScope, now);
        return vouchers.stream()
                .map(VoucherResponse::from)
                .toList();
    }

    /**
     * 2. Validate a voucher code and calculate the discount amount at checkout.
     */
    @Transactional(readOnly = true)
    public ValidateVoucherResponse validateVoucher(ValidateVoucherRequest req) {
        BigDecimal subtotal = req.subtotal() != null ? req.subtotal() : BigDecimal.ZERO;
        String rawCode = req.code() != null ? req.code().trim().toUpperCase() : "";

        if (rawCode.isEmpty()) {
            return ValidateVoucherResponse.invalid("Please enter a voucher code.", subtotal);
        }

        // Step 1: Look up voucher code in database
        Optional<Voucher> opt = voucherRepository.findByCodeIgnoreCase(rawCode);
        if (opt.isEmpty()) {
            return ValidateVoucherResponse.invalid("Voucher code \"" + rawCode + "\" does not exist.", subtotal);
        }

        Voucher voucher = opt.get();

        // Step 2: Check active status
        if (Boolean.FALSE.equals(voucher.getIsActive())) {
            return ValidateVoucherResponse.invalid("Voucher code \"" + voucher.getCode() + "\" is currently inactive.", subtotal);
        }

        LocalDateTime now = LocalDateTime.now();

        // Step 3: Check expiry date
        if (voucher.getExpiryDate() != null && voucher.getExpiryDate().isBefore(now)) {
            return ValidateVoucherResponse.invalid("Voucher code \"" + voucher.getCode() + "\" has expired.", subtotal);
        }

        // Step 4: Check start date
        if (voucher.getStartDate() != null && voucher.getStartDate().isAfter(now)) {
            return ValidateVoucherResponse.invalid("Voucher code \"" + voucher.getCode() + "\" is not valid yet.", subtotal);
        }

        // Step 5: Check item scope (ALL, PACKAGE, PRODUCT)
        String reqScope = (req.scope() != null && !req.scope().isBlank()) ? req.scope().trim().toUpperCase() : "ALL";
        String vScope = (voucher.getScope() != null) ? voucher.getScope().trim().toUpperCase() : "ALL";

        if (!"ALL".equals(vScope) && !"ALL".equals(reqScope) && !vScope.equals(reqScope)) {
            String scopeName = "PACKAGE".equals(vScope) ? "Membership Packages" : "Supplements & Accessories";
            return ValidateVoucherResponse.invalid("Voucher code \"" + voucher.getCode() + "\" only applies to " + scopeName + ".", subtotal);
        }

        // Step 6: Check remaining usage limit (when quantity > 0)
        if (voucher.getQuantity() != null && voucher.getQuantity() > 0
                && voucher.getUsedCount() != null && voucher.getUsedCount() >= voucher.getQuantity()) {
            return ValidateVoucherResponse.invalid("Voucher code \"" + voucher.getCode() + "\" has reached its usage limit.", subtotal);
        }

        // Step 7: Check minimum order value
        BigDecimal minOrder = voucher.getMinOrderValue() != null ? voucher.getMinOrderValue() : BigDecimal.ZERO;
        if (subtotal.compareTo(minOrder) < 0) {
            return ValidateVoucherResponse.invalid(
                    "Minimum order of " + formatVnd(minOrder) + " is required to apply \"" + voucher.getCode() + "\".",
                    subtotal
            );
        }

        // Step 8: Calculate discount amount
        BigDecimal discountAmount;
        if (voucher.getDiscountType() == Voucher.DiscountType.PERCENT) {
            BigDecimal percent = voucher.getDiscountValue() != null ? voucher.getDiscountValue() : BigDecimal.ZERO;
            discountAmount = subtotal.multiply(percent).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);

            if (voucher.getMaxDiscount() != null && voucher.getMaxDiscount().compareTo(BigDecimal.ZERO) > 0) {
                discountAmount = discountAmount.min(voucher.getMaxDiscount());
            }
        } else {
            discountAmount = voucher.getDiscountValue() != null ? voucher.getDiscountValue() : BigDecimal.ZERO;
        }

        // Cap discount at order subtotal
        discountAmount = discountAmount.min(subtotal);
        BigDecimal finalAmount = subtotal.subtract(discountAmount).max(BigDecimal.ZERO);

        String message = String.format("Applied voucher %s (-%s)!", voucher.getCode(), formatVnd(discountAmount));

        return ValidateVoucherResponse.success(
                message,
                discountAmount,
                finalAmount,
                VoucherResponse.from(voucher)
        );
    }

    private String formatVnd(BigDecimal val) {
        if (val == null) return "0 VND";
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.US);
        return nf.format(val) + " VND";
    }

    /**
     * 3. Validate, apply, and atomically consume 1 voucher use on the server for order / package / POS.
     * Returns null if no voucher code was provided.
     */
    @Transactional
    public ValidateVoucherResponse applyAndConsumeVoucher(String rawCode, BigDecimal subtotal, String scope) {
        if (rawCode == null || rawCode.isBlank()) {
            return null;
        }

        ValidateVoucherResponse result = validateVoucher(new ValidateVoucherRequest(rawCode, subtotal, scope));
        if (!result.valid() || result.voucher() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, result.message());
        }

        int updated = voucherRepository.incrementUsedCountIfAvailable(result.voucher().id());
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Voucher code \"" + result.voucher().code() + "\" has just run out of uses!");
        }
        return result;
    }

    /**
     * 4. Restore 1 voucher use when an order/package is cancelled or a QR payment expires.
     */
    @Transactional
    public void releaseVoucher(String rawCode) {
        if (rawCode == null || rawCode.isBlank()) {
            return;
        }
        voucherRepository.decrementUsedCount(rawCode.trim());
    }
}
