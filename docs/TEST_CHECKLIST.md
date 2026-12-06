# Checklist Test Case – Fitness Nutrition System (Backend)

> Tổng: **286 test case** · Nhóm 7 người · Mỗi người ~40 test
> Cập nhật trạng thái bằng cách đổi `☐` → `☑` (xong) hoặc `⚠` (đang fail / bug đã biết)

## 0. Quy ước chung

| Mục | Quy ước |
|---|---|
| Thư mục | `backend/src/test/java/com/fitness/<package giống code>/` |
| Tên class | `<TênService>Test` (unit), `<TênController>SecurityTest`, `<Tính năng>IT` (integration) |
| Tên method | `method_điềuKiện_kếtQuả` – vd: `validateVoucher_expired_returnsInvalid` |
| Loại | **U** = Unit (JUnit 5 + Mockito) · **C** = Controller/Security (`@WebMvcTest` + MockMvc) · **I** = Integration (`@SpringBootTest` + Testcontainers PostgreSQL) |
| Ưu tiên | **P1** = phải xong trước (tiền, bảo mật) · **P2** = nghiệp vụ chính · **P3** = bổ sung |
| Chạy test | `cd backend && mvn test` (unit/controller) · `mvn verify` (kèm integration) |
| Coverage mục tiêu | ≥ 70% dòng lệnh cho package `service` (JaCoCo) |

**Lưu ý:** Test **I** về concurrency/lock **bắt buộc dùng PostgreSQL (Testcontainers)**, không dùng H2.
Các test đánh dấu 🐞 là **bug đã biết**: viết test trước (sẽ fail), sửa code xong test phải pass.

## Bảng phân công

| Mã | Thành viên | Phạm vi | Số test |
|---|---|---|---|
| TV1 | _(điền tên)_ | Thanh toán: SePay, webhook, đối soát, idempotency | 44 |
| TV2 | Anh Tuấn | Voucher, đơn hàng, sản phẩm | 42 |
| TV3 | _(điền tên)_ | Xác thực: login, register, JWT, user | 43 |
| TV4 | Viet  | Booking PT, lịch HLV, scheduler vòng đời | 40 |
| TV5 | _(điền tên)_ | Gói tập, check-in, POS, lễ tân | 37 |
| TV6 | Quang | Dinh dưỡng, giáo án, HLV, tư vấn | 40 |
| TV7 | _(điền tên)_ | **Hạ tầng test** + ma trận phân quyền + integration + module admin phụ | 40 |

> **TV7 làm trước 1–2 ngày:** thêm Testcontainers + JaCoCo vào `pom.xml`, tạo `application-test.properties`, class `AbstractIntegrationTest`, và test-data builder (`TestUsers`, `TestPackages`...) để cả nhóm dùng chung.

---

## TV1 – Thanh toán (`SePayPaymentService`, `PaymentService`, `ReconciliationService`, `PaymentExpirationScheduler`, `IdempotencyKeys`)

| ID | Service | Tên test | Input | Kết quả mong đợi | Loại | Ưu tiên | Phụ trách | ✓ |
|---|---|---|---|---|---|---|---|---|
| PAY-01 | SePayPaymentService | createVietQrPayment_enrollment_createsPending | user, refType=`ENROLLMENT`, refId, amount=500000 | Payment status `PENDING`, có `paymentCode`, có hạn = now + `qr-expire-minutes` | U | P1 | TV1 | ☑ |
| PAY-02 | SePayPaymentService | createVietQrPayment_invalidRefType_throws | refType=`ABC` | `IllegalArgumentException` "Loại tham chiếu không hợp lệ" | U | P2 | TV1 | ☑ |
| PAY-03 | SePayPaymentService | createImmediatePaidPayment_cash_createsPaid | refType=`POS`, method=`CASH` | Payment status `PAID` ngay | U | P2 | TV1 | ☑ |
| PAY-04 | SePayPaymentService | webhook_missingApiKeyConfig_returns500 | Config `webhook-api-key` rỗng | 500 "Chưa cấu hình SePay Webhook API Key" | U | P1 | TV1 | ☑ |
| PAY-05 | SePayPaymentService | webhook_missingAuthHeader_returns401 | Header `Authorization` = null | 401 "Thiếu Header Authorization Apikey" | U | P1 | TV1 | ☑ |
| PAY-06 | SePayPaymentService | webhook_wrongApiKey_returns401 | `Authorization: Apikey sai-key` | 401 "SePay Webhook API Key không hợp lệ" | U | P1 | TV1 | ☑ |
| PAY-07 | SePayPaymentService | webhook_apiKeyCaseInsensitivePrefix_accepted | `Authorization: APIKEY <key đúng>` | Không ném lỗi | U | P3 | TV1 | ☑ |
| PAY-08 | SePayPaymentService | webhook_nullPayload_returns400 | payload = null | 400 "Webhook payload rỗng" | U | P2 | TV1 | ☑ |
| PAY-09 | SePayPaymentService | webhook_transferTypeOut_ignored | `transferType=out` | Không tạo bank_transaction, không đổi payment | U | P1 | TV1 | ☑ |
| PAY-10 | SePayPaymentService | webhook_exactAmount_marksPaidAndActivatesEnrollment | amount = payment.amount, content chứa `paymentCode` | Payment `PAID`, enrollment `PENDING_PAYMENT` → `ACTIVE` | U | P1 | TV1 | ☑ |
| PAY-11 | SePayPaymentService | webhook_exactAmount_order_marksOrderPaid | refType=`ORDER` | Order paymentStatus = `PAID` | U | P1 | TV1 | ☑ |
| PAY-12 | SePayPaymentService | webhook_underpaid_notActivated | amount < payment.amount | Payment KHÔNG `PAID`, bank_transaction được ghi nhận bất thường | U | P1 | TV1 | ☑ |
| PAY-13 | SePayPaymentService | webhook_overpaid_recordedForReconciliation | amount > payment.amount | Ghi bank_transaction để đối soát, không mất tiền | U | P1 | TV1 | ☑ |
| PAY-14 | SePayPaymentService | webhook_noMatchingCode_recordedUnmatched | content không chứa mã hợp lệ | Ghi bank_transaction "không khớp", trả 200 | U | P1 | TV1 | ☑ |
| PAY-15 | SePayPaymentService | webhook_codeInContentLowercase_matched | content=`thanh toan pay123abc` | Khớp đúng payment (mã được upper-case) | U | P2 | TV1 | ☑ |
| PAY-16 | SePayPaymentService | webhook_duplicateTransactionId_ignored | Gửi 2 lần cùng `transactionId` (tuần tự) | Lần 2 bỏ qua, payment chỉ xử lý 1 lần | U | P1 | TV1 | ☑ |
| PAY-17 | SePayPaymentService | webhook_paymentAlreadyExpired_markedLate | Payment `EXPIRED`, tiền về sau | bank_transaction trạng thái `LATE`, enrollment không tự kích hoạt | U | P1 | TV1 | ☑ |
| PAY-18 | SePayPaymentService | cancelPayment_pending_cancelsAndRestoresVoucher | Payment `PENDING`, order có voucher | Payment `CANCELLED`, order hủy, voucher usedCount −1 | U | P1 | TV1 | ☑ |
| PAY-19 | SePayPaymentService | cancelPayment_notPending_throws | Payment `PAID` | 400/409 "Chỉ có thể hủy giao dịch đang chờ thanh toán" | U | P1 | TV1 | ☑ |
| PAY-20 | SePayPaymentService | cancelPayment_otherUser_forbidden | User B hủy payment của user A | 403 "Bạn không có quyền thao tác trên giao dịch này!" | U | P1 | TV1 | ☑ |
| PAY-21 | SePayPaymentService | getPaymentStatus_notFound_404 | paymentCode không tồn tại | 404 "Không tìm thấy giao dịch" | U | P2 | TV1 | ☑ |
| PAY-22 | SePayPaymentService | expireSinglePayment_pending_expiresAndCancelsSource | Payment `PENDING` quá hạn | `EXPIRED`, order/enrollment `CANCELLED`, hoàn kho + voucher | U | P1 | TV1 | ☑ |
| PAY-23 | SePayPaymentService | expireSinglePayment_alreadyPaid_noChange | Payment đã `PAID` | Không đổi gì | U | P1 | TV1 | ☑ |
| PAY-24 | SePayPaymentService | simulatePaidForDev_disabled_403 | `dev-simulate-enabled=false` | 403 "Chế độ giả lập thanh toán đang tắt!" | U | P1 | TV1 | ☑ |
| PAY-25 | SePayPaymentService | simulatePaidForDev_enabled_marksPaid | enabled=true, payment `PENDING` | Payment `PAID` | U | P3 | TV1 | ☑ |
| PAY-26 | SePayPaymentService | reactivateLatePayment_order_rejected | tx gắn payment refType=`ORDER` | 400 "Chỉ kích hoạt lại được gói tập..." | U | P2 | TV1 | ☑ |
| PAY-27 | SePayPaymentService | reactivateLatePayment_enrollment_activates | tx LATE, refType=`ENROLLMENT` | Enrollment `ACTIVE`, payment `PAID` | U | P2 | TV1 | ☑ |
| PAY-28 | SePayPaymentService | 🐞 restoreVoucher_concurrentWithApply_noLostUpdate | 1 luồng hủy (hoàn voucher) + 1 luồng dùng voucher đồng thời | usedCount cuối = đúng (không mất cập nhật) | I | P1 | TV1 | ☑ |
| PAY-29 | SePayPaymentService | webhookAndExpire_concurrent_onlyOneWins | Webhook + scheduler expire cùng lúc trên 1 payment | Kết quả cuối nhất quán: `PAID` **hoặc** `EXPIRED`+`LATE`, không cả hai | I | P1 | TV1 | ☑ |
| PAY-30 | PaymentController | webhook_concurrentDuplicate_bothReturn200 | 2 request cùng `transactionId` song song | Cả 2 trả 200, 1 trả `duplicate=true`, chỉ 1 bank_transaction | I | P1 | TV1 | ☑ |
| PAY-31 | PaymentService | getMyPaymentHistory_returnsOnlyOwn | User A có 2 payment, B có 1 | A chỉ thấy 2 payment của A | U | P2 | TV1 | ☑ |
| PAY-32 | PaymentService | getMyPaymentHistory_empty_returnsEmptyList | User chưa thanh toán | List rỗng, không lỗi | U | P3 | TV1 | ☑ |
| PAY-33 | PaymentExpirationScheduler | expireOverduePayments_expiresOnlyOverdue | 2 payment quá hạn, 1 chưa | Chỉ 2 cái bị `EXPIRED` | U | P1 | TV1 | ☑ |
| PAY-34 | PaymentExpirationScheduler | expireOverduePayments_oneFails_othersContinue | 1 payment ném exception | Các payment khác vẫn được xử lý | U | P2 | TV1 | ☑ |
| PAY-35 | PaymentExpirationScheduler | expireOverduePayments_none_noop | Không có payment quá hạn | Không gọi `expireSinglePayment` | U | P3 | TV1 | ☑ |
| PAY-36 | ReconciliationService | resolve_notFound_404 | txId không tồn tại | 404 "Không tìm thấy giao dịch #" | U | P2 | TV1 | ☑ |
| PAY-37 | ReconciliationService | resolve_alreadyResolved_throws | tx đã xử lý | 400/409 "Giao dịch đã được xử lý" | U | P1 | TV1 | ☑ |
| PAY-38 | ReconciliationService | resolve_invalidAction_400 | action=`XYZ` | 400 "Cách xử lý không hợp lệ" | U | P2 | TV1 | ☑ |
| PAY-39 | ReconciliationService | resolve_reactivateNonLate_rejected | action=reactivate, tx không phải `LATE` | 400 "Chỉ kích hoạt lại được khoản chuyển trễ (LATE)" | U | P2 | TV1 | ☑ |
| PAY-40 | ReconciliationService | summary_countsByStatus | Dữ liệu tx nhiều trạng thái | Số đếm từng trạng thái đúng | U | P3 | TV1 | ☑ |
| PAY-41 | IdempotencyKeys | normalize_nullBlankValidInvalid | null / "  " / "abc12345" / "abc" / "a b!@#45678" / chuỗi 65 ký tự | null / null / "abc12345" / 400 / 400 / 400 | U | P1 | TV1 | ☑ |
| PAY-42 | SePayPaymentService | webhook_paymentAlreadyCancelled_markedLate | Payment CANCELLED (khách hủy popup rồi mới CK) | Payment giữ CANCELLED, bank_transaction LATE + báo Admin/Staff, không kích hoạt | U | P1 | TV1 | ☑ |
| PAY-43 | SePayPaymentService | reactivateLatePayment_cancelledEnrollmentWithVoucher_reconsumesVoucher | tx LATE, enrollment CANCELLED có voucher SALE10 | Payment PAID, enrollment ACTIVE, trừ lại 1 lượt voucher (incrementUsedCountIfAvailable) | U | P1 | TV1 | ☑ |
| PAY-44 | SePayPaymentService | reactivateLatePayment_voucherOutOfSlots_throws409 | tx LATE, enrollment có voucher nhưng đã hết lượt | 409 "Mã giảm giá ... đã hết lượt sử dụng...", rollback transaction | U | P2 | TV1 | ☑ |

---

## TV2 – Voucher, đơn hàng, sản phẩm (`VoucherService`, `AdminVoucherService`, `OrderService`, `AdminOrderService`, `AdminProductService`, `ProductService`)

| ID | Service | Tên test | Input | Kết quả mong đợi | Loại | Ưu tiên | Phụ trách | ✓ |
|---|---|---|---|---|---|---|---|---|
| VOU-01 | VoucherService | validateVoucher_emptyCode_invalid | code = "" | Invalid "Vui lòng nhập mã giảm giá." | U | P1 | TV2 | ✓ |
| VOU-02 | VoucherService | validateVoucher_notExist_invalid | code = `KHONGCO` | Invalid "... không tồn tại trong hệ thống." | U | P1 | TV2 | ✓ |
| VOU-03 | VoucherService | validateVoucher_expired_invalid | expiryDate = hôm qua | Invalid "... đã hết hạn sử dụng." | U | P1 | TV2 | ✓ |
| VOU-04 | VoucherService | validateVoucher_notStarted_invalid | startDate = ngày mai | Invalid "... chưa đến thời gian áp dụng." | U | P1 | TV2 | ✓ |
| VOU-05 | VoucherService | validateVoucher_outOfQuantity_invalid | quantity=10, usedCount=10 | Invalid "... đã hết lượt sử dụng." | U | P1 | TV2 | ✓ |
| VOU-06 | VoucherService | validateVoucher_belowMinOrder_invalid | minOrder=500k, orderTotal=300k | Invalid "Đơn tối thiểu ..." | U | P1 | TV2 | ✓ |
| VOU-07 | VoucherService | validateVoucher_wrongScope_invalid | scope=`PACKAGE`, áp cho `PRODUCT` | Invalid "... chỉ áp dụng cho ..." | U | P1 | TV2 | ✓ |
| VOU-08 | VoucherService | validateVoucher_percentWithCap_discountCapped | 20%, cap 100k, order 1tr | discount = 100k | U | P1 | TV2 | ✓ |
| VOU-09 | VoucherService | validateVoucher_fixedGreaterThanTotal_notNegative | fixed 500k, order 300k | discount ≤ 300k, tổng sau giảm ≥ 0 | U | P1 | TV2 | ✓ |
| VOU-10 | VoucherService | validateVoucher_caseInsensitiveCode_valid | code=`sale10` (DB: `SALE10`) | Valid | U | P3 | TV2 | ✓ |
| VOU-11 | VoucherService | applyAndConsumeVoucher_lastSlotTaken_409 | `incrementUsedCountIfAvailable` trả 0 | 409 "... vừa hết lượt sử dụng!" | U | P1 | TV2 | ✓ |
| VOU-12 | VoucherService | applyAndConsume_concurrent_neverExceedsQuantity | quantity=5, 20 luồng cùng apply | Đúng 5 thành công, usedCount = 5 | I | P1 | TV2 | ✓ |
| VOU-13 | VoucherService | releaseVoucher_decrementsNotBelowZero | usedCount=0 → release | usedCount vẫn 0 | U | P2 | TV2 | ✓ |
| VOU-14 | VoucherService | getAvailableVouchers_filtersExpiredAndFull | 1 hợp lệ, 1 hết hạn, 1 hết lượt | Chỉ trả 1 voucher hợp lệ | U | P2 | TV2 | ✓ |
| AVO-01 | AdminVoucherService | createVoucher_duplicateCode_409 | code đã tồn tại | 409 | U | P2 | TV2 | ✓ |
| AVO-02 | AdminVoucherService | createVoucher_valid_saved | Request đầy đủ | Voucher lưu, usedCount=0 | U | P2 | TV2 | ✓ |
| AVO-03 | AdminVoucherService | updateVoucher_quantityBelowUsed_400 | quantity=3, usedCount=5 | 400 "Quantity cannot be less than used count" | U | P2 | TV2 | ✓ |
| AVO-04 | AdminVoucherService | deleteVoucher_alreadyUsed_rejected | usedCount > 0 | Không xóa (lỗi/không cho phép) | U | P2 | TV2 | ✓ |
| AVO-05 | AdminVoucherService | deleteVoucher_unused_deleted | usedCount = 0 | Xóa thành công | U | P3 | TV2 | ✓ |
| ORD-01 | OrderService | createOrder_emptyItems_400 | items = [] | 400 "Order must contain at least one item" | U | P1 | TV2 | ✓ |
| ORD-02 | OrderService | createOrder_quantityZero_400 | quantity = 0 | 400 "Product Quantity must > 0" | U | P1 | TV2 | ✓ |
| ORD-03 | OrderService | createOrder_productNotFound_404 | productId không tồn tại | 404 | U | P1 | TV2 | ✓ |
| ORD-04 | OrderService | createOrder_insufficientStock_409 | stock=2, mua 3 | 409, stock không đổi | U | P1 | TV2 | ✓ |
| ORD-05 | OrderService | createOrder_valid_decreasesStockAndCreatesQr | stock=10, mua 2, VietQR | stock=8, order `PENDING`, có payment QR | U | P1 | TV2 | ✓ |
| ORD-06 | OrderService | createOrder_nonVietQrMethod_400 | method=`COD` | 400 "Vui lòng chọn chuyển khoản VietQR..." | U | P2 | TV2 | ✓ |
| ORD-07 | OrderService | createOrder_withVoucher_totalDiscounted | voucher 10%, tổng 1tr | total = 900k, usedCount +1 | U | P1 | TV2 | ✓ |
| ORD-08 | OrderService | createOrder_sameIdempotencyKey_returnsExisting | Gọi 2 lần cùng key | Lần 2 trả order cũ, stock chỉ trừ 1 lần | U | P1 | TV2 | ✓ |
| ORD-09 | OrderService | createOrder_duplicateProductLines_merged | items: [P1×1, P1×2] | 1 order_item P1×3 (không vi phạm unique) | U | P2 | TV2 | ✓ |
| ORD-10 | OrderService | createOrder_concurrentLastItem_onlyOneSucceeds | stock=1, 2 user đặt song song | 1 thành công, 1 nhận 409, stock=0 | I | P1 | TV2 | ✓ |
| ORD-11 | OrderService | getMyOrderById_otherUser_404or403 | User B xem order của A | 404/403, không lộ dữ liệu | U | P1 | TV2 | ✓ |
| ORD-12 | OrderService | getMyOrders_returnsOnlyOwn | A có 2 order, B có 1 | A thấy 2 | U | P2 | TV2 | ✓ |
| AOR-01 | AdminOrderService | updateOrderStatus_validTransition_ok | `PENDING` → `CONFIRMED` | Thành công | U | P2 | TV2 | ✓ |
| AOR-02 | AdminOrderService | updateOrderStatus_invalidTransition_rejected | `COMPLETED` → `PENDING` | Lỗi 400 | U | P2 | TV2 | ✓ |
| AOR-03 | AdminOrderService | updateOrderStatus_cancel_restoresStockAndCancelsPayment | `PENDING` → `CANCELLED` | Stock hoàn lại, payment `CANCELLED` | U | P1 | TV2 | ✓ |
| AOR-04 | AdminOrderService | 🐞 cancelOrder_concurrentWithNewOrder_stockConsistent | Hủy đơn + đặt đơn mới cùng sản phẩm song song | Stock cuối đúng (không mất cập nhật) | I | P1 | TV2 | ✓ |
| AOR-05 | AdminOrderService | getOrderById_notFound_404 | id không tồn tại | 404 | U | P3 | TV2 | ✓ |
| APR-01 | AdminProductService | create_valid_statusActiveWhenStock | stock=5 | status `ACTIVE` | U | P2 | TV2 | ✓ |
| APR-02 | AdminProductService | create_zeroStock_statusOutOfStock | stock=0 | status `OUT_OF_STOCK` | U | P2 | TV2 | ✓ |
| APR-03 | AdminProductService | addStock_fromOutOfStock_becomesActive | stock=0, add 10 | stock=10, `ACTIVE` | U | P2 | TV2 | ✓ |
| APR-04 | AdminProductService | addStock_nonPositive_rejected | add = 0 hoặc −5 | Lỗi 400 | U | P2 | TV2 | ✓ |
| APR-05 | AdminProductService | 🐞 addStock_concurrentWithOrder_noLostUpdate | Nhập kho + đặt hàng song song | stock cuối = đầu + nhập − mua | I | P1 | TV2 | ✓ |
| PRD-01 | ProductService | getProductById_notFound_404 | id không tồn tại | 404 | U | P3 | TV2 | ✓ |

---

## TV3 – Xác thực & người dùng (`LoginService`, `RegisterService`, `JwtTokenProvider`, `JwtAuthenticationFilter`, `RegistrationRateLimiter`, `UserService`, `PhoneNumbers`, `GoogleAuthService`)

| ID | Service | Tên test | Input | Kết quả mong đợi | Loại | Ưu tiên | Phụ trách | ✓ |
|---|---|---|---|---|---|---|---|---|
| AUT-01 | LoginService | login_emptyLoginId_400 | loginId = "" | 400 "Vui lòng nhập số điện thoại, tên đăng nhập hoặc email" | U | P1 | TV3 | ✓ |
| AUT-02 | LoginService | login_byEmail_success | Email + mật khẩu đúng | Trả JWT + thông tin user | U | P1 | TV3 | ✓ |
| AUT-03 | LoginService | login_byPhoneVariants_success | `0912345678` / `+84912345678` | Đều đăng nhập được cùng user | U | P1 | TV3 | ✓ |
| AUT-04 | LoginService | login_byUsernameCaseInsensitive_success | `TuanNguyen` vs DB `tuannguyen` | Thành công | U | P2 | TV3 | ✓ |
| AUT-05 | LoginService | login_wrongPassword_401 | Mật khẩu sai | 401 "...hoặc mật khẩu không chính xác" | U | P1 | TV3 | ✓ |
| AUT-06 | LoginService | login_unknownUser_401SameMessage | loginId không tồn tại | 401 **cùng thông báo** với sai mật khẩu (không lộ user tồn tại) | U | P1 | TV3 | ✓ |
| AUT-07 | LoginService | login_lockedAccount_403 | User bị khóa | 403 "Tài khoản của bạn đã bị khóa..." | U | P1 | TV3 | ✓ |
| AUT-08 | LoginService | processGoogleUser_emailLinkedToOtherGoogle_409 | Email đã gắn googleId khác | Lỗi "Email này đã được liên kết với một tài khoản Google khác" | U | P1 | TV3 | ✓ |
| AUT-09 | LoginService | processGoogleUser_newUser_createdWithUniqueUsername | Email mới, username trùng | Tạo user, username được thêm hậu tố | U | P2 | TV3 | ✓ |
| REG-01 | RegisterService | registerWithPhone_passwordMismatch_400 | password ≠ confirm | 400 "Mật khẩu xác nhận không khớp!" | U | P1 | TV3 | ✓ |
| REG-02 | RegisterService | registerWithPhone_phoneExists_409 | SĐT đã đăng ký | 409 | U | P1 | TV3 | ✓ |
| REG-03 | RegisterService | registerWithPhone_emailExistsIgnoreCase_409 | `A@X.COM` khi DB có `a@x.com` | 409 "Email này đã được sử dụng!" | U | P1 | TV3 | ✓ |
| REG-04 | RegisterService | registerWithPhone_valid_passwordHashedRoleClient | Dữ liệu hợp lệ | User role `CLIENT`, mật khẩu đã BCrypt (≠ plain) | U | P1 | TV3 | ✓ |
| REG-05 | RegisterService | registerWithPhone_concurrentSamePhone_onlyOne | 2 request cùng SĐT song song | 1 thành công, 1 lỗi 409 (unique DB) | I | P2 | TV3 | ✓ |
| JWT-01 | JwtTokenProvider | generateToken_containsSubjectAndUid | Authentication với User id=5 | `getUsernameFromToken` = username, `getUserIdFromToken` = 5 | U | P1 | TV3 | ✓ |
| JWT-02 | JwtTokenProvider | validateToken_expired_false | expiration-ms = 1, chờ | `false` | U | P1 | TV3 | ✓ |
| JWT-03 | JwtTokenProvider | validateToken_wrongSignature_false | Token ký bằng key khác | `false` | U | P1 | TV3 | ✓ |
| JWT-04 | JwtTokenProvider | validateToken_tamperedPayload_false | Sửa payload (đổi sub) giữ chữ ký | `false` | U | P1 | TV3 | ✓ |
| JWT-05 | JwtTokenProvider | validateToken_garbage_false | "abc", "", null | `false`, không ném exception | U | P2 | TV3 | ✓ |
| JWT-06 | JwtTokenProvider | init_shortSecret_fallsBackRandom | secret 10 ký tự | Vẫn khởi tạo, token sinh ra validate được | U | P2 | TV3 | ✓ |
| JWT-07 | JwtTokenProvider | init_invalidExpiration_usesDefault | expiration-ms = "abc" / "-5" | Dùng 86400000 | U | P3 | TV3 | ✓ |
| FLT-01 | JwtAuthenticationFilter | noToken_noAuthentication | Không header | SecurityContext rỗng, request vẫn đi tiếp | U | P1 | TV3 | ✓ |
| FLT-02 | JwtAuthenticationFilter | validToken_setsAuthentication | Bearer token hợp lệ | Authentication = user trong DB | U | P1 | TV3 | ✓ |
| FLT-03 | JwtAuthenticationFilter | lockedUserValidToken_notAuthenticated | Token hợp lệ nhưng user đã bị khóa | Không set authentication | U | P1 | TV3 | ✓ |
| FLT-04 | JwtAuthenticationFilter | 🐞 uidDeleted_emailReused_notAuthenticated | Token uid=5 (đã xóa), email đã gán cho user id=9 | **Không** đăng nhập thành user 9 | U | P1 | TV3 | ✓ |
| RL-01 | RegistrationRateLimiter | underLimit_allowed | 5 lần/giờ, gọi 5 lần | Cả 5 cho phép | U | P2 | TV3 | ✓ |
| RL-02 | RegistrationRateLimiter | overLimit_blocked | Gọi lần thứ 6 | Bị chặn | U | P1 | TV3 | ✓ |
| RL-03 | RegistrationRateLimiter | differentIps_independent | IP A hết lượt, IP B gọi | IP B vẫn được | U | P3 | TV3 | ✓ |
| USR-01 | UserService | changePassword_wrongCurrent_400 | current sai | 400 "Mật khẩu hiện tại không chính xác!" | U | P1 | TV3 | ✓ |
| USR-02 | UserService | changePassword_sameAsOld_400 | new = old | 400 "Mật khẩu mới không được trùng với mật khẩu cũ!" | U | P2 | TV3 | ✓ |
| USR-03 | UserService | changePassword_confirmMismatch_400 | new ≠ confirm | 400 "Xác nhận mật khẩu mới không khớp!" | U | P2 | TV3 | ✓ |
| USR-04 | UserService | changePassword_googleNoPassword_400 | User Google chưa có mật khẩu | 400 "Tài khoản Google chưa có mật khẩu khởi tạo..." | U | P2 | TV3 | ✓ |
| USR-05 | UserService | setInitialPassword_alreadyHasPassword_400 | User đã có mật khẩu | 400 "Tài khoản đã có mật khẩu..." | U | P2 | TV3 | ✓ |
| USR-06 | UserService | updateProfile_phoneTakenByOther_409 | SĐT của user khác | 409 "Số điện thoại này đã được tài khoản khác sử dụng..." | U | P1 | TV3 | ✓ |
| USR-07 | UserService | updateProfile_phoneAccountChangePhone_rejected | User đăng ký bằng SĐT đổi SĐT | Lỗi "Tài khoản đăng nhập bằng SĐT không thể tự đổi SĐT..." | U | P2 | TV3 | ✓ |
| USR-08 | UserService | updateUserStatus_lockAdmin_rejected | Khóa user role ADMIN | Lỗi "Không thể khóa tài khoản Quản trị viên (ADMIN)!" | U | P1 | TV3 | ✓ |
| USR-09 | UserService | updateUserStatus_lockSelf_rejected | Admin tự khóa mình | Lỗi "Không thể tự khóa tài khoản của chính mình!" | U | P1 | TV3 | ✓ |
| USR-10 | UserService | updateUserStatus_staffLockTrainer_rejected | STAFF khóa TRAINER | Lỗi "Lễ tân chỉ được khóa hoặc mở khóa tài khoản hội viên!" | U | P1 | TV3 | ✓ |
| PHN-01 | PhoneNumbers | normalize_variants | `0912 345 678`, `+84912345678`, `84912345678` | Cùng một dạng chuẩn | U | P2 | TV3 | ✓ |
| PHN-02 | PhoneNumbers | isValidVnMobile_invalid | `0123`, `abc`, `0012345678` | `false` | U | P2 | TV3 | ✓ |
| PHN-03 | PhoneNumbers | looksLikePhone_emailOrUsername_false | `a@x.com`, `tuan` | `false` | U | P3 | TV3 | ✓ |
| PHN-04 | PhoneNumbers | requireValid_invalid_throws400 | `123` | 400 | U | P3 | TV3 | ✓ |
| GGL-01 | GoogleAuthService | verifyGoogleToken_invalid_401 | Token giả | 401 "Thông tin tài khoản Google không hợp lệ" | U | P2 | TV3 | ✓ |

---

## TV4 – Booking PT & lịch HLV (`BookingService`, `TrainerBookingService`, `PtScheduleSlots`, `LifecycleMaintenanceScheduler`)

| ID | Service | Tên test | Input | Kết quả mong đợi | Loại | Ưu tiên | Phụ trách | ✓ |
|---|---|---|---|---|---|---|---|---|
| BKG-01 | BookingService | createPtBooking_notLoggedIn_401 | user = null | "Người dùng chưa đăng nhập" | U | P2 | TV4 | ☑ |
| BKG-02 | BookingService | createPtBooking_forOtherUser_403 | userId ≠ user hiện tại | "Bạn chỉ có thể đặt lịch cho chính mình" | U | P1 | TV4 | ☑ |
| BKG-03 | BookingService | createPtBooking_trainerNotFound_404 | trainerId sai | 404 "Không tìm thấy huấn luyện viên" | U | P2 | TV4 | ☑ |
| BKG-04 | BookingService | createPtBooking_trainerInactive_400 | Trainer `INACTIVE` | "Huấn luyện viên hiện không hoạt động" | U | P2 | TV4 | ☑ |
| BKG-05 | BookingService | createPtBooking_noSlot_400 | slot = null | "Vui lòng chọn khung giờ tập cố định" | U | P2 | TV4 | ☑ |
| BKG-06 | BookingService | createPtBooking_slotNotInFixedList_400 | slot 10:15 | "Khung giờ không hợp lệ... 6 khung giờ cố định (90 phút)" | U | P1 | TV4 | ☑ |
| BKG-07 | BookingService | createPtBooking_startInPast_400 | startDate = hôm qua | "Thời gian bắt đầu khóa tập phải ở tương lai" | U | P1 | TV4 | ☑ |
| BKG-08 | BookingService | createPtBooking_invalidScheduleDays_400 | scheduleDays = `XYZ` | "Lịch học theo tuần không hợp lệ" | U | P2 | TV4 | ☑ |
| BKG-09 | BookingService | createPtBooking_trainerFull_409 | maxClasses=5, đã có 5 lớp | 409 "... đã nhận đủ ... lớp" | U | P1 | TV4 | ☑ |
| BKG-10 | BookingService | createPtBooking_trainerSlotOverlap_409 | Cùng giờ, ngày trong tuần giao nhau với lớp khác của HLV | 409 "... đã có lớp khác của HLV" | U | P1 | TV4 | ☑ |
| BKG-11 | BookingService | createPtBooking_clientOwnOverlap_409 | Client đã có lịch cùng khung giờ | 409 "Bạn đã có lịch tập khác vào khung giờ ..." | U | P1 | TV4 | ☑ |
| BKG-12 | BookingService | createPtBooking_blockedSlot_409 | Slot HLV đã khóa | 409 "Khung giờ này HLV đã khóa lịch" | U | P1 | TV4 | ☑ |
| BKG-13 | BookingService | createPtBooking_nonOverlappingDays_ok | Cùng giờ nhưng T2-T4-T6 vs T3-T5-T7 | Thành công | U | P2 | TV4 | ☑ |
| BKG-14 | BookingService | 🐞 createPtBooking_concurrentLastSeat_onlyOne | maxClasses còn 1 chỗ, 2 client đặt song song | Chỉ 1 thành công, số lớp ≤ maxClasses | I | P1 | TV4 | ☑ |
| BKG-15 | BookingService | cancelBooking_otherUser_403 | User B hủy lịch của A | "Bạn không có quyền hủy lịch hẹn này" | U | P1 | TV4 | ☑ |
| BKG-16 | BookingService | cancelBooking_completed_400 | status `COMPLETED` | "Không thể hủy lịch hẹn đã hoàn thành" | U | P2 | TV4 | ☑ |
| BKG-17 | BookingService | cancelBooking_alreadyCancelled_400 | status `CANCELLED` | "Lịch hẹn này đã được hủy trước đó" | U | P3 | TV4 | ☑ |
| BKG-18 | BookingService | cancelBooking_confirmedTooLate_400 | `CONFIRMED`, còn ít hơn thời gian tối thiểu | "Chỉ được hủy lịch hẹn đã xác nhận trước giờ tập tối thiểu ..." | U | P1 | TV4 | ☑ |
| BKG-19 | BookingService | cancelBooking_valid_notifiesTrainer | Hủy hợp lệ | status `CANCELLED`, tạo notification cho HLV | U | P2 | TV4 | ☑ |
| TBK-01 | TrainerBookingService | updateStatusByTrainer_otherTrainer_403 | HLV B duyệt lịch của HLV A | "Bạn không có quyền duyệt lịch của HLV khác" | U | P1 | TV4 | ☑ |
| TBK-02 | TrainerBookingService | updateStatusByTrainer_invalidStatus_400 | status = `COMPLETED` | "HLV chỉ có thể xác nhận (CONFIRMED), từ chối (REJECTED) hoặc hủy..." | U | P2 | TV4 | ☑ |
| TBK-03 | TrainerBookingService | confirm_capacityFull_409 | Xác nhận khi HLV đã đủ lớp | 409 "... đã đủ ..." | U | P1 | TV4 | ☑ |
| TBK-04 | TrainerBookingService | confirm_overlapOtherClass_409 | Lớp chờ trùng giờ với lớp đã xác nhận | 409 "... đã bị trùng với lớp #" | U | P1 | TV4 | ☑ |
| TBK-05 | TrainerBookingService | completeBooking_notConfirmed_400 | status `PENDING` | "Chỉ hoàn thành được lịch đã xác nhận" | U | P2 | TV4 | ☑ |
| TBK-06 | TrainerBookingService | completeBooking_valid_notifiesClient | `CONFIRMED` | `COMPLETED`, notification "... đã hoàn thành..." | U | P2 | TV4 | ☑ |
| TBK-07 | TrainerBookingService | reschedule_wrongStatus_400 | `COMPLETED` | "Chỉ đổi giờ lịch đang chờ hoặc đã xác nhận" | U | P2 | TV4 | ☑ |
| TBK-08 | TrainerBookingService | reschedule_toBlockedSlot_409 | Slot mới đã khóa | 409 "HLV đã khóa khung giờ này" | U | P2 | TV4 | ☑ |
| TBK-09 | TrainerBookingService | reschedule_toOverlap_409 | Slot mới trùng lớp khác | 409 | U | P1 | TV4 | ☑ |
| TBK-10 | TrainerBookingService | reschedule_byNonStaff_403 | CLIENT gọi đổi lịch kiểu lễ tân | "Chỉ STAFF hoặc ADMIN mới có quyền thực hiện" | U | P2 | TV4 | ☑ |
| TBK-11 | TrainerBookingService | updateBlockedSlot_hasBooking_409 | Khóa giờ đã có lịch đặt | 409 "Không thể khóa giờ đã có lịch đặt" | U | P2 | TV4 | ☑ |
| TBK-12 | TrainerBookingService | createReview_notCompleted_400 | Booking chưa hoàn thành | "Chỉ có thể đánh giá buổi tập đã hoàn thành" | U | P2 | TV4 | ☑ |
| TBK-13 | TrainerBookingService | createReview_twice_409 | Đánh giá lần 2 | 409 "Buổi tập này đã được đánh giá" | U | P2 | TV4 | ☑ |
| TBK-14 | TrainerBookingService | createReview_otherUsersBooking_403 | User B đánh giá booking của A | "Bạn chỉ có thể đánh giá buổi tập của mình" | U | P1 | TV4 | ☑ |
| TBK-15 | TrainerBookingService | updateReview_noReview_404 | Chưa có review | "Buổi tập này chưa có đánh giá để cập nhật" | U | P3 | TV4 | ☑ |
| TBK-16 | TrainerBookingService | getBookingReview_unrelatedUser_403 | User không liên quan | "Bạn không có quyền xem đánh giá của buổi tập này" | U | P2 | TV4 | ☑ |
| SLT-01 | PtScheduleSlots | normalizeScheduleDays_variants | `"2,4,6"`, `"6,2,4"`, `""`, `"9"` | `"2,4,6"`, `"2,4,6"`, null, null | U | P2 | TV4 | ☑ | (Khi test đúng định dạng MON..SUN:)
| SLT-02 | PtScheduleSlots | daysOverlap_cases | (`2,4,6`,`3,5,7`) / (`2,4`,`4,6`) | false / true | U | P1 | TV4 | ☑ |(Khi test đúng định dạng MON..SUN:)
| SLT-03 | PtScheduleSlots | findByCode_invalid_empty | code không tồn tại | Optional rỗng / null | U | P3 | TV4 | ☑ |
| LCS-01 | LifecycleMaintenanceScheduler | expireOverdueEnrollments_onlyPastEndDate | 1 enrollment hết hạn hôm qua, 1 còn hạn | Chỉ cái hết hạn chuyển `EXPIRED` | U | P1 | TV4 | ☑ |
| LCS-02 | LifecycleMaintenanceScheduler | cancelStalePendingBookings_pastStart_cancelled | Booking `PENDING` đã quá giờ bắt đầu | `CANCELLED` + notification "Yêu cầu đặt PT đã tự động hủy" | U | P2 | TV4 | ☑ |
---

## TV5 – Gói tập, check-in, POS, lễ tân (`PackageEnrollmentService`, `PackageService`, `PackageDetailService`, `AdminPackageService`, `CheckInService`, `StaffPosService`, `StaffMemberService`)

| ID | Service | Tên test | Input | Kết quả mong đợi | Loại | Ưu tiên | Phụ trách | ✓ |
|---|---|---|---|---|---|---|---|---|
| ENR-01 | PackageEnrollmentService | enrollPackage_userNotFound_404 | Email không tồn tại | 404 "Không tìm thấy tài khoản người dùng" | U | P2 | TV5 | ☐ |
| ENR-02 | PackageEnrollmentService | enrollPackage_packageNotFound_404 | packageId sai | 404 "Không tìm thấy gói tập với ID" | U | P2 | TV5 | ☐ |
| ENR-03 | PackageEnrollmentService | enrollPackage_packageSuspended_400 | Gói tạm ngưng bán | 400 "Gói tập này hiện đang tạm ngưng mở bán" | U | P1 | TV5 | ☐ |
| ENR-04 | PackageEnrollmentService | enrollPackage_invalidDuration_400 | duration ≤ 0 | 400 "Thời hạn gói tập không hợp lệ" | U | P2 | TV5 | ☐ |
| ENR-05 | PackageEnrollmentService | enrollPackage_trainerNotFound_404 | trainerId sai | 404 "Không tìm thấy huấn luyện viên đã chọn" | U | P2 | TV5 | ☐ |
| ENR-06 | PackageEnrollmentService | enrollPackage_valid_pendingPaymentWithQr | Dữ liệu hợp lệ | `PENDING_PAYMENT`, endDate = startDate + duration, có QR | U | P1 | TV5 | ☐ |
| ENR-07 | PackageEnrollmentService | enrollPackage_withVoucher_priceDiscountedAndConsumed | Voucher hợp lệ | Giá giảm đúng, usedCount +1 | U | P1 | TV5 | ☐ |
| ENR-08 | PackageEnrollmentService | enrollPackage_sameIdempotencyKey_returnsExisting | Gọi 2 lần cùng key | Chỉ 1 enrollment, voucher chỉ trừ 1 lần | U | P1 | TV5 | ☐ |
| ENR-09 | PackageEnrollmentService | enrollPackage_concurrentSameKey_oneRecord | 2 request song song cùng key | Chỉ 1 bản ghi, cả 2 trả cùng kết quả | I | P1 | TV5 | ☐ |
| ENR-10 | PackageEnrollmentService | updateStatus_notFound_404 | id sai | 404 "Không tìm thấy lượt đăng ký gói tập với ID" | U | P3 | TV5 | ☐ |
| PKG-01 | PackageService | getAllActivePackages_excludesInactive | 2 active, 1 inactive | Trả 2 | U | P3 | TV5 | ☐ |
| PKG-02 | PackageDetailService | deletePackage_hasEnrollments_rejected | Gói đã có người đăng ký | Không xóa (lỗi hoặc soft delete) | U | P2 | TV5 | ☐ |
| PKG-03 | PackageDetailService | updatePackage_valid_updated | Đổi giá, tên | Lưu đúng | U | P3 | TV5 | ☐ |
| PKG-04 | PackageDetailService | getPackageStatistics_countsCorrect | Dữ liệu mẫu | Số liệu đúng | U | P3 | TV5 | ☐ |
| PKG-05 | AdminPackageService | createPackage_invalidPrice_400 | price ≤ 0 | 400 | U | P2 | TV5 | ☐ |
| PKG-06 | AdminPackageService | createPackage_valid_saved | Request hợp lệ | Lưu, trạng thái active | U | P3 | TV5 | ☐ |
| CHK-01 | CheckInService | recordCheckIn_memberNotFound_404 | memberId sai | 404 "Không tìm thấy học viên với ID" | U | P2 | TV5 | ☐ |
| CHK-02 | CheckInService | recordCheckIn_phoneNotVerified_rejected | SĐT chưa xác thực | Lỗi "... chưa xác thực số điện thoại..." | U | P1 | TV5 | ☐ |
| CHK-03 | CheckInService | recordCheckIn_noActivePackage_rejected | Gói hết hạn / chưa kích hoạt | Lỗi "... không có gói tập đang hoạt động hoặc gói tập đã hết hạn!" | U | P1 | TV5 | ☐ |
| CHK-04 | CheckInService | recordCheckIn_within2Hours_409 | Đã check-in 1 giờ trước | 409 "... (Chưa quá 2 giờ)!" | U | P1 | TV5 | ☐ |
| CHK-05 | CheckInService | recordCheckIn_after2Hours_ok | Lần trước 2 giờ 1 phút | Thành công | U | P2 | TV5 | ☐ |
| CHK-06 | CheckInService | recordCheckIn_packageEndsToday_ok | endDate = hôm nay | Thành công (biên ngày) | U | P2 | TV5 | ☐ |
| CHK-07 | CheckInService | 🐞 recordCheckIn_doubleScanConcurrent_onlyOne | 2 lần quét song song | Chỉ 1 lượt check-in | I | P3 | TV5 | ☐ |
| POS-01 | StaffPosService | processPosSale_packageNotFound_404 | packageId sai | 404 | U | P2 | TV5 | ☐ |
| POS-02 | StaffPosService | processPosSale_cash_activeAndCheckedIn | method=`CASH` | Enrollment `ACTIVE`, payment `PAID`, có check-in | U | P1 | TV5 | ☐ |
| POS-03 | StaffPosService | processPosSale_vietQr_pendingPayment | method=`VIETQR` | Enrollment `PENDING_PAYMENT`, có QR | U | P1 | TV5 | ☐ |
| POS-04 | StaffPosService | processPosSale_cardOwnedByOther_rejected | Mã thẻ thuộc hội viên khác | Lỗi "... đã thuộc về hội viên ..." | U | P2 | TV5 | ☐ |
| POS-05 | StaffPosService | processPosSale_staffNotFound_rejected | staff = null | Lỗi "Không tìm thấy thông tin lễ tân!" | U | P3 | TV5 | ☐ |
| POS-06 | StaffPosService | getTodayPosSummary_onlyToday | Giao dịch hôm qua + hôm nay | Chỉ tính hôm nay | U | P3 | TV5 | ☐ |
| STF-01 | StaffMemberService | resetMemberPassword_admin_rejected | Target role ADMIN | Lỗi "Không thể cấp lại mật khẩu tài khoản Quản trị viên tại quầy." | U | P1 | TV5 | ☐ |
| STF-02 | StaffMemberService | resetMemberPassword_trainer_rejected | Target role TRAINER | Lỗi "Lễ tân chỉ được cấp lại mật khẩu cho hội viên!" | U | P1 | TV5 | ☐ |
| STF-03 | StaffMemberService | resetMemberPassword_client_returnsTempPassword | Target CLIENT | Trả mật khẩu tạm, DB lưu hash | U | P1 | TV5 | ☐ |
| STF-04 | StaffMemberService | verifyPhone_noPhone_rejected | Hội viên chưa có SĐT | Lỗi "Hội viên chưa có số điện thoại..." | U | P2 | TV5 | ☐ |
| STF-05 | StaffMemberService | verifyPhone_valid_marksVerified | SĐT hợp lệ | phoneVerified = true | U | P2 | TV5 | ☐ |
| STF-06 | StaffMemberService | reclaimPhone_verifiedOnOtherAccount_rejected | SĐT đã xác thực ở tài khoản khác | Lỗi "... Không thể thu hồi." | U | P2 | TV5 | ☐ |
| STF-07 | StaffMemberService | reclaimPhone_unverified_movedToOwner | SĐT chưa xác thực ở tài khoản khác | Chuyển SĐT sang chủ sở hữu, tài khoản cũ bị gỡ | U | P2 | TV5 | ☐ |
| STF-08 | StaffMemberService | getMemberMembership_noEnrollment | Hội viên chưa đăng ký gói | Trả "Chưa đăng ký gói tập" | U | P3 | TV5 | ☐ |

---

## TV6 – Dinh dưỡng, giáo án, HLV, tư vấn (`NutritionTargetService`, `NutritionPlanService`, `WorkoutPlanService`, `DiaryService`, `MealService`, `ProgressService`, `TrainerService`, `TrainerProfileService`, `TrainerClientService`, `TrainerRelationshipService`, `ConsultationService`)

| ID | Service | Tên test | Input | Kết quả mong đợi | Loại | Ưu tiên | Phụ trách | ✓ |
|---|---|---|---|---|---|---|---|---|
| NUT-01 | NutritionTargetService | getNutritionTarget_none_404 | User chưa có mục tiêu | Lỗi "Chưa có mục tiêu dinh dưỡng cho user id" | U | P2 | TV6 | ☑ |
| NUT-02 | NutritionTargetService | getNutritionTarget_otherClient_403 | Client A xem của B | Lỗi "Không có quyền xem mục tiêu dinh dưỡng..." | U | P1 | TV6 | ☑ |
| NUT-03 | NutritionTargetService | upsert_trainerNotManagingClient_403 | HLV cập nhật học viên không phụ trách | Lỗi "Học viên này không thuộc danh sách bạn phụ trách" | U | P1 | TV6 | ☑ |
| NUT-04 | NutritionTargetService | upsert_trainerWithoutProfile_rejected | Tài khoản TRAINER chưa có hồ sơ | Lỗi "Tài khoản HLV chưa có hồ sơ huấn luyện viên" | U | P3 | TV6 | ☑ |
| NUT-05 | NutritionTargetService | upsert_new_created_existing_updated | Lần 1 tạo, lần 2 sửa | 1 bản ghi duy nhất, giá trị mới | U | P2 | TV6 | ☑ |
| NUT-06 | NutritionTargetService | upsert_invalidValues_400 | calories âm, protein âm | 400 (validation) | U | P2 | TV6 | ☑ |
| NPL-01 | NutritionPlanService | createPlan_valid_itemsSortedSaved | Plan + 3 item | Lưu đủ, đúng sort_order | U | P2 | TV6 | ☑ |
| NPL-02 | NutritionPlanService | createPlan_notManagedClient_403 | HLV tạo cho học viên không phụ trách | 403 | U | P1 | TV6 | ☑ |
| NPL-03 | NutritionPlanService | getMyPlans_onlyOwn | A có 2 plan, B có 1 | A thấy 2 | U | P2 | TV6 | ☑ |
| WKP-01 | WorkoutPlanService | createPlan_duplicateDayIndex_rejected | 2 ngày cùng day_index | Lỗi (unique `plan_id, day_index`) | U | P2 | TV6 | ☑ |
| WKP-02 | WorkoutPlanService | createPlan_notManagedClient_403 | HLV tạo cho học viên không phụ trách | 403 | U | P1 | TV6 | ☑ |
| WKP-03 | WorkoutPlanService | getPlanById_otherClient_403or404 | Client B xem plan của A | 403/404 | U | P1 | TV6 | ☑ |
| WKP-04 | WorkoutPlanService | updatePlan_otherTrainer_403 | HLV B sửa plan của HLV A | 403 | U | P1 | TV6 | ☑ |
| WKP-05 | WorkoutPlanService | getPlansForClient_trainerManaged_ok | HLV xem học viên mình phụ trách | Trả danh sách | U | P3 | TV6 | ☑ |
| DIA-01 | DiaryService | createDiaryEntry_valid_saved | meal, ngày, khẩu phần | Lưu, calo tính đúng theo khẩu phần | U | P2 | TV6 | ☑ |
| DIA-02 | DiaryService | getDiaryByDate_sumsCalories | 3 entry trong ngày | Tổng calo/macro đúng | U | P2 | TV6 | ☑ |
| DIA-03 | DiaryService | deleteDiaryEntry_otherUser_403or404 | Xóa entry của user khác | 403/404, không xóa | U | P1 | TV6 | ☑ |
| DIA-04 | DiaryService | createDiaryEntry_invalidQuantity_400 | quantity ≤ 0 | 400 | U | P3 | TV6 | ☑ |
| MEL-01 | MealService | getMeals_filterByKeyword | keyword "gà" | Chỉ món chứa "gà" | U | P3 | TV6 | ☑ |
| MEL-02 | MealService | toResponse_mapsAllFields | Entity đầy đủ | DTO đúng các trường | U | P3 | TV6 | ☑ |
| PRG-01 | ProgressService | createMyRecord_valid_saved | Cân nặng, % mỡ | Lưu với user hiện tại | U | P2 | TV6 | ☑ |
| PRG-02 | ProgressService | createMyRecord_invalidWeight_400 | weight ≤ 0 | 400 | U | P3 | TV6 | ☑ |
| PRG-03 | ProgressService | deleteMyRecord_otherUser_rejected | Xóa record của người khác | 403/404 | U | P1 | TV6 | ☑ |
| PRG-04 | ProgressService | getMyRecords_sortedByDate | 3 record | Sắp xếp theo ngày | U | P3 | TV6 | ☑ |
| TRN-01 | TrainerService | createTrainer_valid_userRoleTrainer | Request hợp lệ | Tạo trainer + user role TRAINER | U | P2 | TV6 | ☑ |
| TRN-02 | TrainerService | getAllTrainers_publicExcludesInactive | 2 active, 1 inactive | Public chỉ thấy 2, admin thấy 3 | U | P2 | TV6 | ☑ |
| TRN-03 | TrainerService | updateTrainerStatus_inactive_hiddenPublic | Đổi sang INACTIVE | Không xuất hiện ở API public | U | P2 | TV6 | ☑ |
| TRN-04 | TrainerService | getTrainerById_notFound_404 | id sai | 404 | U | P3 | TV6 | ☑ |
| TRN-05 | TrainerService | getTrainerSchedule_showsBookedAndBlocked | Có lịch + slot khóa | Lịch trả đúng trạng thái từng slot | U | P2 | TV6 | ☑ |
| TRP-01 | TrainerProfileService | updateMyProfile_valid_updated | Bio, chuyên môn | Lưu đúng | U | P3 | TV6 | ☑ |
| TRP-02 | TrainerProfileService | getMyProfile_noProfile_404 | User TRAINER chưa có hồ sơ | 404 | U | P3 | TV6 | ☑ |
| TRC-01 | TrainerClientService | getMyClients_onlyAssigned | HLV có 2 học viên | Trả đúng 2 | U | P2 | TV6 | ☑ |
| TRC-02 | TrainerClientService | getClientDetail_notManaged_403 | Học viên không thuộc HLV | 403 | U | P1 | TV6 | ☑ |
| TRR-01 | TrainerRelationshipService | isManagedClient_viaTrainerClient_true | Có bản ghi trainer_clients | true | U | P2 | TV6 | ☑ |
| TRR-02 | TrainerRelationshipService | isManagedClient_viaActiveBooking_true | Có booking active | true | U | P2 | TV6 | ☑ |
| TRR-03 | TrainerRelationshipService | isManagedClient_noRelation_false | Không liên quan | false | U | P2 | TV6 | ☑ |
| CNS-01 | ConsultationService | sendMessage_notRelated_403 | Client nhắn HLV không phụ trách mình | 403 | U | P1 | TV6 | ☑ |
| CNS-02 | ConsultationService | sendMessage_valid_createsSingleUnreadNotification | Gửi 3 tin liên tiếp | Chỉ 1 notification chưa đọc (không spam) | U | P2 | TV6 | ☑ |
| CNS-03 | ConsultationService | getMessages_marksAsRead | Mở hội thoại | Tin của bên kia → đã đọc | U | P2 | TV6 | ☑ |
| CNS-04 | ConsultationService | getUnreadSummary_countsPerTrainer | 2 HLV, mỗi người vài tin | Đếm đúng từng HLV | U | P3 | TV6 | ☑ |

---

### Ghi chú triển khai TV6 (đối chiếu code thật)

- NUT-02: ném AccessDeniedException (Spring map thành 403); message có kèm user id.
- NUT-06: service không tự validate; ràng buộc nằm ở NutritionTargetRequest (@Min, @NotNull), test kiểm tra qua Validator.
- TRN-04: service trả 
ull, controller mới map 404.
- TRP-02: TRAINER chưa có hồ sơ → 403 (404 chỉ khi không thấy tài khoản).
- DIA-01/02/04: DiaryEntry không có trường khẩu phần/quantity/macro; service lưu nguyên calories client gửi và không tự cộng.
- DIA-03: 403 khi xóa nhật ký của user khác.
- MEL-01: getMeals chỉ lọc theo category, không có tìm kiếm theo keyword.
- PRG-02: ràng buộc cân nặng nằm ở @DecimalMin trên DTO; service không chặn.
- PRG-03: 404 (truy vấn theo user id).
- WKP-01: service chặn trùng dayIndex → 400 trước khi save (không phải lỗi unique DB).
- WKP-03: 403 khi không có quyền xem giáo án.

## TV7 – Hạ tầng test, phân quyền, integration, module admin phụ

### 7a. Ma trận phân quyền (`SecurityConfig`) – dùng `@ParameterizedTest`

| ID | Service | Tên test | Input | Kết quả mong đợi | Loại | Ưu tiên | Phụ trách | ✓ |
|---|---|---|---|---|---|---|---|---|
| SEC-01 | SecurityConfig | adminEndpoints_nonAdmin_403 | CLIENT/TRAINER/STAFF gọi `/api/admin/users`, `/api/admin/vouchers`, `/api/admin/reports/...` | 403 | C | P1 | TV7 | ☐ |
| SEC-02 | SecurityConfig | adminEndpoints_admin_200 | ADMIN gọi các endpoint trên | 200 | C | P1 | TV7 | ☐ |
| SEC-03 | SecurityConfig | protectedEndpoints_noToken_401 | Không token: `/api/users/**`, `/api/bookings/**`, `/api/payments/**`, `/api/auth/me` | 401 | C | P1 | TV7 | ☐ |
| SEC-04 | SecurityConfig | trainerEndpoints_client_403 | CLIENT gọi `/api/trainer/**` | 403 | C | P1 | TV7 | ☐ |
| SEC-05 | SecurityConfig | staffEndpoints_clientOrTrainer_403 | CLIENT/TRAINER gọi `/api/checkins/**`, `/api/staff/**` | 403 | C | P1 | TV7 | ☐ |
| SEC-06 | SecurityConfig | publicEndpoints_noToken_ok | `GET /api/packages`, `/api/products`, `/api/trainers`, `/api/equipments`, `/api/vouchers`; `POST /api/leads`, `/api/auth/login`, `/api/vouchers/validate` | Không bị 401/403 | C | P1 | TV7 | ☐ |
| SEC-07 | SecurityConfig | webhook_noJwt_reachesController | `POST /api/payments/webhook/sepay` không JWT | Vào controller (lỗi Apikey nếu sai, không phải 401 JWT) | C | P1 | TV7 | ☐ |
| SEC-08 | SecurityConfig | equipmentWrite_nonAdmin_403 | STAFF `POST/PUT/DELETE /api/equipments` | 403 | C | P2 | TV7 | ☐ |
| SEC-09 | SecurityConfig | actuator_nonAdmin_403 | CLIENT gọi `/actuator/**` | 403 | C | P2 | TV7 | ☐ |
| SEC-10 | SecurityConfig | nutritionPlans_trainer_403 | TRAINER gọi `/api/nutrition-plans/**` | 403 | C | P3 | TV7 | ☐ |
| SEC-11 | SecurityConfig | leadsRead_client_403 | CLIENT `GET /api/leads` | 403 | C | P2 | TV7 | ☐ |
| SEC-12 | SecurityConfig | cors_allowedOrigin_ok_otherBlocked | Origin `http://localhost:5173` vs `http://evil.com` | Có / không có header CORS | C | P3 | TV7 | ☐ |

### 7b. Xử lý lỗi & validation (`GlobalExceptionHandler`, DTO)

| ID | Service | Tên test | Input | Kết quả mong đợi | Loại | Ưu tiên | Phụ trách | ✓ |
|---|---|---|---|---|---|---|---|---|
| ERR-01 | GlobalExceptionHandler | validationError_returns400WithFieldErrors | Body thiếu field `@NotBlank` | 400 + danh sách lỗi theo field | C | P2 | TV7 | ☐ |
| ERR-02 | GlobalExceptionHandler | dataIntegrity_returns409NoSqlLeak | Ném `DataIntegrityViolationException` | 409, message không chứa câu SQL / tên constraint | C | P2 | TV7 | ☐ |
| ERR-03 | GlobalExceptionHandler | malformedJson_returns400 | Body `{abc` | 400 | C | P3 | TV7 | ☐ |
| ERR-04 | GlobalExceptionHandler | unexpectedException_returns500NoStackTrace | RuntimeException bất kỳ | 500, không lộ stack trace | C | P2 | TV7 | ☐ |

### 7c. Integration (Testcontainers PostgreSQL)

| ID | Service | Tên test | Input | Kết quả mong đợi | Loại | Ưu tiên | Phụ trách | ✓ |
|---|---|---|---|---|---|---|---|---|
| INT-01 | Flyway | migrate_emptyDb_allVersionsApplied | DB trống | V1→V3 chạy thành công, `flyway_schema_history` có 3 bản ghi | I | P1 | TV7 | ☐ |
| INT-02 | Flyway | hibernateValidate_matchesSchema | Khởi động app với `ddl-auto=validate` | Context load OK (entity khớp schema) | I | P1 | TV7 | ☐ |
| INT-03 | Flyway | seedData_loginAdmin_success | Tài khoản seed từ V2 | Đăng nhập được | I | P2 | TV7 | ☐ |
| INT-04 | E2E API | flow_registerLoginEnrollPayWebhook_active | Register → login → enroll → webhook SePay giả | Enrollment `ACTIVE` | I | P1 | TV7 | ☐ |
| INT-05 | E2E API | flow_orderExpire_stockAndVoucherRestored | Đặt hàng có voucher → chạy scheduler expire | Stock + voucher hoàn lại | I | P1 | TV7 | ☐ |
| INT-06 | E2E API | flow_posCashSale_checkInRecorded | Staff bán gói tiền mặt | Enrollment ACTIVE + check-in | I | P2 | TV7 | ☐ |
| INT-07 | E2E API | idor_userACannotAccessUserBData | Token A gọi API order/booking/diary/progress của B | 403/404 cho tất cả | I | P1 | TV7 | ☐ |

### 7d. Module admin phụ

| ID | Service | Tên test | Input | Kết quả mong đợi | Loại | Ưu tiên | Phụ trách | ✓ |
|---|---|---|---|---|---|---|---|---|
| FIL-01 | FileStorageService | storeFile_empty_rejected | File rỗng | Lỗi "Vui lòng chọn tệp tin cần tải lên!" | U | P2 | TV7 | ☐ |
| FIL-02 | FileStorageService | storeFile_nonImage_rejected | `virus.exe`, `a.pdf` | Lỗi "Chỉ chấp nhận tệp hình ảnh..." | U | P1 | TV7 | ☐ |
| FIL-03 | FileStorageService | storeFile_pathTraversal_safeName | Tên `../../etc/passwd.png` | File lưu trong thư mục uploads, tên được làm sạch | U | P1 | TV7 | ☐ |
| FIL-04 | FileStorageService | storeFile_fakeExtension_rejected | `shell.php.png` chứa nội dung không phải ảnh | Bị từ chối (hoặc ghi nhận để sửa) | U | P2 | TV7 | ☐ |
| FIL-05 | FileStorageService | isTrustedGoogleAvatarHost_cases | `lh3.googleusercontent.com` / `evil.com` | true / false | U | P2 | TV7 | ☐ |
| LED-01 | LeadService | createLead_invalidPhone_400 | SĐT sai | 400 | U | P3 | TV7 | ☐ |
| LED-02 | LeadService | updateLeadStatus_valid_updated | `NEW` → `CONTACTED` | Lưu đúng | U | P3 | TV7 | ☐ |
| NTF-01 | NotificationService | markAsRead_otherUsersNotification_rejected | Đánh dấu thông báo của người khác | 403/404, không đổi | U | P1 | TV7 | ☐ |
| NTF-02 | NotificationService | markAllAsRead_onlyOwn | A và B đều có thông báo chưa đọc | Chỉ của A được đánh dấu | U | P2 | TV7 | ☐ |
| NTF-03 | NotificationService | deleteNotification_otherUser_rejected | Xóa thông báo của người khác | 403/404 | U | P2 | TV7 | ☐ |
| EQP-01 | EquipmentService | deleteEquipment_notFound_404 | id sai | 404 | U | P3 | TV7 | ☐ |
| EQP-02 | EquipmentService | addEquipment_invalid_400 | Thiếu tên | 400 | U | P3 | TV7 | ☐ |
| RPT-01 | AdminReportService | getRevenueReport_dateBoundaries | Giao dịch 23:59 ngày cuối tháng & 00:00 ngày đầu tháng sau | Thuộc đúng tháng | U | P2 | TV7 | ☐ |
| RPT-02 | AdminReportService | getRevenueReport_onlyPaidCounted | Payment PAID + PENDING + CANCELLED | Chỉ tính PAID | U | P1 | TV7 | ☐ |
| RPT-03 | AdminReportService | getDashboardSummary_countsCorrect | Dữ liệu mẫu | Số hội viên, doanh thu, gói active đúng | U | P3 | TV7 | ☐ |
| SET-01 | AdminSettingsService | updateSettings_valid_persisted | Đổi giá trị setting | `getAllSettings` trả giá trị mới | U | P3 | TV7 | ☐ |
| SET-02 | AdminSettingsService | updateSettings_invalidValue_400 | Giá trị sai kiểu (chữ cho số) | 400 | U | P3 | TV7 | ☐ |

---

## Tổng kết

| Thành viên | P1 | P2 | P3 | Tổng |
|---|---|---|---|---|
| TV1 – Thanh toán | 26 | 13 | 5 | 44 |
| TV2 – Voucher/Đơn hàng | 23 | 15 | 4 | 42 |
| TV3 – Xác thực | 25 | 14 | 4 | 43 |
| TV4 – Booking | 17 | 20 | 3 | 40 |
| TV5 – Gói tập/Check-in/POS | 13 | 15 | 9 | 37 |
| TV6 – Dinh dưỡng/HLV | 10 | 19 | 11 | 40 |
| TV7 – Hạ tầng/Phân quyền | 16 | 14 | 10 | 40 |
| **Tổng** | **130** | **110** | **46** | **286** |

### Lộ trình gợi ý (2 tuần)
1. **Ngày 1–2:** TV7 dựng hạ tầng test. Mọi người đọc code service mình phụ trách.
2. **Tuần 1:** Mọi người làm xong các test **P1**. Test 🐞 sẽ fail (đúng mong đợi), tạo issue để sửa.
3. **Tuần 2:** Làm **P2**, sửa các bug 🐞, rồi làm **P3** nếu còn thời gian.
4. **Cuối kỳ:** Chạy `mvn verify` và xem báo cáo JaCoCo, mục tiêu coverage của `service` ≥ 70%.

### Quy tắc làm việc
- Mỗi người làm trên nhánh `test/<module>` rồi mở PR. Cần 1 người khác review trước khi merge.
- Không merge test đang fail, **trừ** test 🐞 đã gắn `@Disabled("Bug #<issue>")`.
- Sửa bug ở đâu thì thêm test tái hiện bug đó.
