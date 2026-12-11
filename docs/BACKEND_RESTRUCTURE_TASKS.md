# Phân chia nhiệm vụ: Tái cấu trúc thư mục Backend

> Mục tiêu: chia `controller/`, `service/`, `dto/` thành các folder con theo vai trò và chức năng.
> **Chỉ di chuyển file, KHÔNG sửa logic.**
> URL API, database, frontend **không bị ảnh hưởng**.

## Tiến độ

| Giai đoạn | Người | Phần việc | Trạng thái |
|---|---|---|---|
| 1 | TV1 | Controller Admin | ✅ Xong |
| 1 | TV2 | Service Admin + JaCoCo | ✅ Xong |
| 1 | TV3 | DTO Admin | ✅ Xong |
| 1 | TV4 | Trainer | ✅ Xong |
| 1 | TV5 | Staff | ✅ Xong |
| 1 | TV6 | Auth | ✅ Xong |
| 1 | TV7 | Payment, Scheduler, Util, Exception | ⬜ Chưa làm |
| 2 | TV1 | `membership` (gói tập) | ⬜ Chưa làm |
| 2 | TV2 | `shop` (đơn hàng, sản phẩm, voucher) | ⬜ Chưa làm |
| 2 | TV3 | `booking` (đặt lịch, tư vấn, HLV) | ⬜ Chưa làm |
| 2 | TV4 | `workout` + DTO `trainer` còn lại | ⬜ Chưa làm |
| 2 | TV5 | `nutrition` (dinh dưỡng, nhật ký) | ⬜ Chưa làm |
| 2 | TV6 | `common` (user, thông báo, file, lead, thiết bị) | ⬜ Chưa làm |
| 2 | TV7 | `payment` (controller + DTO) + kiểm tra cuối | ⬜ Chưa làm |

> Làm xong phần nào thì đổi ⬜ → ✅ trong bảng trên và tick `[x]` ở checklist bên dưới.

---

## 1. Quy tắc chung (BẮT BUỘC đọc trước khi làm)

1. **Không ai sửa code backend khác trong thời gian refactor.** Tính năng đang làm dở thì commit/push
   trước, hoặc để sau khi refactor xong rồi rebase.
2. **Merge TUẦN TỰ theo thứ tự trong bảng Tiến độ.** Có thể làm và push nhánh riêng trước, nhưng trước khi
   merge phải cập nhật theo nhánh chung (xem mục 2) để tránh conflict ở dòng `import`.
3. **Dùng IntelliJ để di chuyển:** chọn nhiều file bằng `Cmd`/`Ctrl` + click (hoặc `Shift` + click để chọn một dãy)
   → nhấn `F6` (*Refactor → Move Class*) → nhập package mới → **Refactor**.
   - IntelliJ tự tạo folder, tự sửa `package` và `import`. **Không cần tạo folder trước.**
   - Nếu F6 chỉ hiện ô *"To directory"* thì IntelliJ chưa nhận project Maven: chuột phải `backend/pom.xml`
     → **Add as Maven Project**, chọn JDK 21, đợi load xong rồi thử lại.
   - **Không kéo thả bằng Finder/VS Code** (cách này không sửa `package`/`import`).
4. Chỉ di chuyển **đúng các file được giao**. Nếu IntelliJ báo lỗi thì báo nhóm, không tự ý chuyển file khác.
5. Test của class nào thì chuyển theo class đó (cùng package trong `src/test/java`).
6. **Không đặt tên package là `package`** (đây là từ khoá của Java), nên dùng `membership`.
7. Trước khi push phải chạy:
   ```bash
   cd backend
   export JAVA_HOME=$(/usr/libexec/java_home -v 21)   # macOS, cần JDK 21
   ./mvnw -q compile
   ./mvnw test
   ```
   Cả hai lệnh phải thành công thì mới push.

---

## 2. Quy trình cho mỗi thành viên

```bash
git checkout refactor/backend-structure
git pull
git checkout -b refactor/<ten-phan-viec>        # ví dụ: refactor/p2-shop

# ... di chuyển file bằng IntelliJ (F6) ...

./mvnw -q compile && ./mvnw test
git add -A backend/          # CHỈ add backend/, KHÔNG dùng "git add -A" cho cả repo
git commit -m "refactor(backend): move <phan-viec> into subpackages"
git push -u origin refactor/<ten-phan-viec>
```
→ Tạo PR vào nhánh **`refactor/backend-structure`** (KHÔNG phải `main`).

**Trước khi merge**, nếu đã có PR khác merge vào nhánh chung sau khi bạn tạo nhánh:
```bash
git fetch
git rebase origin/refactor/backend-structure    # conflict ở import → giữ cả các import mới
./mvnw -q compile && ./mvnw test
git push --force-with-lease                     # chỉ dùng cho nhánh riêng của bạn
```
Merge xong thì **nhắn nhóm cho người tiếp theo**. Cuối cùng TV7 tạo PR `refactor/backend-structure` → `main`.

Đường dẫn gốc: `backend/src/main/java/com/fitness/` (gọi tắt là `com.fitness`)

---

## 3. Giai đoạn 1: Chia theo vai trò

### ✅ TV1: Controller Admin
Đã tạo nhánh chung `refactor/backend-structure`.
Chuyển 11 file `controller/` → `com.fitness.controller.admin`:
- [x] AdminBankTransactionController, AdminBookingController, AdminOrderController, AdminPackageController
- [x] AdminPackageEnrollmentController, AdminProductController, AdminReportController, AdminSettingsController
- [x] AdminTrainerController, AdminUserController, AdminVoucherController

### ✅ TV2: Service Admin (+ test, JaCoCo)
`service/` → `com.fitness.service.admin`:
- [x] AdminOrderService, AdminPackageService, AdminProductService, AdminReportService, AdminSettingsService, AdminVoucherService

Test → `com.fitness.service.admin`:
- [x] AdminOrderServiceTest, AdminProductServiceTest, AdminVoucherServiceTest, AdminOrderConcurrencyIT, AdminProductConcurrencyIT

- [x] `pom.xml`: rule JaCoCo đổi `com.fitness.service` → `com.fitness.service*`

### ✅ TV3: DTO Admin
`dto/` → `com.fitness.dto.admin` (19 file):
- [x] AdminDashboardSummaryResponse, AdminEnrollmentReportResponse, AdminOrderItemResponse, AdminOrderResponse
- [x] AdminPackageResponse, AdminProductResponse, AdminUpdateUserRequest, BankTransactionResponse
- [x] CreatePackageRequest, CreateVoucherRequest, ResolveBankTransactionRequest, RevenueReportResponse
- [x] UpdateEnrollmentStatusRequest, UpdateOrderStatusRequest, UpdateStockRequest, UpdateTrainerStatusRequest
- [x] UpdateUserStatusRequest, UpdateVoucherRequest, UserManagementResponse

### ✅ TV4: Trainer
- [x] Controller → `com.fitness.controller.trainer`: TrainerBookingController, TrainerClientController,
      TrainerNutritionPlanController, TrainerProfileController, TrainerWorkoutPlanController
- [x] Service → `com.fitness.service.trainer`: TrainerBookingService, TrainerClientService, TrainerProfileService
- [x] Test → `com.fitness.service.trainer`: TrainerClientServiceTest, TrainerProfileServiceTest

### ✅ TV5: Staff
- [x] Controller → `com.fitness.controller.staff`: StaffMemberController, StaffPosController, CheckInController
- [x] Service → `com.fitness.service.staff`: StaffMemberService, StaffPosService, TempPasswords, CheckInService
- [x] DTO → `com.fitness.dto.staff`: MemberLookupResponse, PosSaleRequest, PosSaleResponse,
      StaffResetPasswordResponse, CheckInRequest, CheckInResponse

### ✅ TV6: Auth
- [x] Controller → `com.fitness.controller.auth`: LoginController, RegisterController, PasswordResetController
- [x] Service → `com.fitness.service.auth`: LoginService, RegisterService, GoogleAuthService, CustomUserDetailsService,
      PasswordResetService, EmailService, EmailOtpService, DisposableEmailChecker
- [x] DTO → `com.fitness.dto.auth`: LoginRequest, LoginResponse, GoogleLoginRequest, GoogleUserInfo,
      RegisterOtpRequest, RegisterVerifyOtpRequest, ForgotPasswordOtpRequest, ResetPasswordOtpRequest,
      OtpSentResponse, SetPasswordRequest
- [x] Test → `com.fitness.service.auth`: LoginServiceTest, RegisterServiceTest, RegisterServiceIT, GoogleAuthServiceTest,
      PasswordResetServiceTest, EmailOtpServiceTest, DisposableEmailCheckerTest

### ⬜ TV7: Payment, Scheduler, Util, Exception
Service payment (`service/` → `com.fitness.service.payment`):
- [ ] PaymentService
- [ ] SePayPaymentService
- [ ] ReconciliationService

Scheduler (`service/` → `com.fitness.service.scheduler`):
- [ ] LifecycleMaintenanceScheduler
- [ ] PaymentExpirationScheduler

Util (`service/` → `com.fitness.service.util`):
- [ ] PhoneNumbers
- [ ] IdempotencyKeys
- [ ] PtScheduleSlots

Test (chuyển theo package tương ứng):
- [ ] PaymentServiceTest, SePayPaymentServiceTest, SePayPaymentConcurrencyIT, ReconciliationServiceTest → `service.payment`
- [ ] PaymentExpirationSchedulerTest → `service.scheduler`
- [ ] IdempotencyKeysTest, PhoneNumbersTest → `service.util`

⚠️ `OrderController` và `PackageEnrollmentController` đang viết tên đầy đủ `com.fitness.service.IdempotencyKeys`
ngay trong code. Kiểm tra IntelliJ đã sửa thành `com.fitness.service.util.IdempotencyKeys` chưa.

**Đổi tên folder `Exception` → `exception`** (chuẩn Java, package viết thường):
- [ ] Dùng IntelliJ *Refactor → Rename* trên package. Nếu làm bằng git trên macOS thì phải làm 2 bước
      (vì macOS không phân biệt hoa/thường):
```bash
git mv backend/src/main/java/com/fitness/Exception backend/src/main/java/com/fitness/exception_tmp
git mv backend/src/main/java/com/fitness/exception_tmp backend/src/main/java/com/fitness/exception
```
rồi sửa các dòng `package`/`import` `com.fitness.Exception` thành `com.fitness.exception`.

---

## 4. Giai đoạn 2: Chia các file dùng chung theo chức năng

> Bắt đầu **sau khi giai đoạn 1 đã merge hết**. Mỗi người nhận trọn một chức năng (controller + service + dto + test).
> Mỗi chức năng dùng **cùng một tên folder** trong `controller/`, `service/`, `dto/`.
> Nhánh đặt tên `refactor/p2-<chuc-nang>`.

### ⬜ TV1: `membership` (gói tập)
- [ ] Controller → `com.fitness.controller.membership`: PackageController, PackageEnrollmentController
- [ ] Service → `com.fitness.service.membership`: PackageService, PackageDetailService, PackageEnrollmentService
- [ ] DTO → `com.fitness.dto.membership`: EnrollmentRequest, EnrollmentResponse, PackageDeleteResponse,
      PackageDetailResponse, PackageResponse, PackageStatisticsResponse, UpdatePackageRequest

### ⬜ TV2: `shop` (đơn hàng, sản phẩm, voucher)
- [ ] Controller → `com.fitness.controller.shop`: OrderController, ProductController, VoucherController
- [ ] Service → `com.fitness.service.shop`: OrderService, ProductService, VoucherService
- [ ] DTO → `com.fitness.dto.shop`: OrderItemRequest, OrderRequest, OrderResponse, OrderSummaryResponse,
      ProductDetailResponse, ProductRequest, ProductResponse, ValidateVoucherRequest, ValidateVoucherResponse, VoucherResponse
- [ ] Test → `com.fitness.service.shop`: OrderServiceTest, OrderConcurrencyIT, ProductServiceTest,
      VoucherServiceTest, VoucherConcurrencyIT
- ⚠️ `repository/VoucherRepositoryIT` **giữ nguyên** (vì `repository/` không đổi).

### ⬜ TV3: `booking` (đặt lịch PT, tư vấn, HLV)
- [ ] Controller → `com.fitness.controller.booking`: BookingController, ConsultationController, TrainerController
- [ ] Service → `com.fitness.service.booking`: BookingService, ConsultationService, TrainerService, TrainerRelationshipService
- [ ] DTO → `com.fitness.dto.booking`: BookPtRequest, BookPtResponse, BookingResponse, CompleteBookingRequest,
      RescheduleBookingRequest, UpdateBookingStatusRequest, ConsultationMessageRequest, ConsultationMessageResponse,
      ConsultationSummaryResponse, ConsultationTrainerResponse, ReviewRequest, ReviewResponse,
      TrainerRequest, TrainerResponse, TrainerScheduleResponse
- [ ] Test → `com.fitness.service.booking`: ConsultationServiceTest, TrainerServiceTest, TrainerRelationshipServiceTest

### ⬜ TV4: `workout` + DTO trainer còn lại
- [ ] Controller → `com.fitness.controller.workout`: WorkoutPlanController, ProgressController
- [ ] Service → `com.fitness.service.workout`: WorkoutPlanService, ProgressService
- [ ] DTO → `com.fitness.dto.workout`: WorkoutPlanRequest, WorkoutPlanResponse, WorkoutPlanDayRequest,
      WorkoutPlanDayResponse, WorkoutPlanExerciseRequest, WorkoutPlanExerciseResponse, BodyRecordRequest, BodyRecordResponse
- [ ] DTO → `com.fitness.dto.trainer`: BlockedSlotRequest, TrainerClientDetailResponse, TrainerClientResponse,
      TrainerProfileResponse, TrainerProfileUpdateRequest
- [ ] Test → `com.fitness.service.workout`: WorkoutPlanServiceTest, ProgressServiceTest

### ⬜ TV5: `nutrition` (dinh dưỡng, nhật ký)
- [ ] Controller → `com.fitness.controller.nutrition`: MealController, NutritionPlanController,
      NutritionTargetController, DiaryController
- [ ] Service → `com.fitness.service.nutrition`: MealService, NutritionPlanService, NutritionTargetService, DiaryService
- [ ] DTO → `com.fitness.dto.nutrition`: MealResponse, NutritionPlanRequest, NutritionPlanResponse,
      NutritionPlanItemRequest, NutritionPlanItemResponse, NutritionTargetRequest, NutritionTargetResponse,
      DiaryEntryRequest, DiaryEntryResponse
- [ ] Test → `com.fitness.service.nutrition`: MealServiceTest, NutritionPlanServiceTest, NutritionTargetServiceTest, DiaryServiceTest

### ⬜ TV6: `common` (user, thông báo, file, lead, thiết bị)
- [ ] Controller → `com.fitness.controller.common`: UserController, NotificationController, FileController,
      LeadController, EquipmentController
- [ ] Service → `com.fitness.service.common`: UserService, NotificationService, FileStorageService, LeadService, EquipmentService
- [ ] DTO → `com.fitness.dto.common`: ChangePasswordRequest, UpdateProfileRequest, UserProfileResponse, UserResponse,
      NotificationResponse, FileUploadResponse, LeadRequest, LeadResponse,
      EquipmentRequest, EquipmentResponse, EquipmentDetailResponse, EquipmentDeleteResponse
- [ ] Test → `com.fitness.service.common`: UserServiceTest

### ⬜ TV7: `payment` + kiểm tra cuối
- [ ] Controller → `com.fitness.controller.payment`: PaymentController
- [ ] DTO → `com.fitness.dto.payment`: PaymentHistoryResponse, PaymentInfoResponse, SePayWebhookRequest
- [ ] Test → `com.fitness.controller.payment`: PaymentControllerTest, PaymentControllerIT

**Kiểm tra cuối cùng:**
- [ ] `controller/`, `service/`, `dto/` không còn file `.java` nào ở folder gốc (chỉ còn folder con)
- [ ] `./mvnw verify` chạy hết (cần bật Docker cho các test `*IT`)
- [ ] Chạy app, đăng nhập bằng admin/trainer/staff/member, mở thử vài trang của mỗi vai trò
- [ ] Tạo PR `refactor/backend-structure` → `main`, báo cả nhóm merge xong thì **rebase các nhánh đang làm**

---

## 5. Những phần GIỮ NGUYÊN (không ai động vào)
- `config/`, `model/`, `repository/`
- `FitnessApplication.java` phải ở **`com.fitness`** (nếu chuyển đi thì Spring sẽ không quét thấy các class)
- `src/main/resources/` (properties, Flyway migration)
- Test trong `src/test/java/com/fitness/config/` và `repository/`

## 6. Cấu trúc sau khi hoàn thành
```
com.fitness
├── FitnessApplication.java
├── config/  model/  repository/  exception/
├── controller/  admin, auth, staff, trainer, booking, common, membership, nutrition, payment, shop, workout
├── service/     admin, auth, staff, trainer, booking, common, membership, nutrition, payment, shop, workout,
│                scheduler, util
└── dto/         admin, auth, staff, trainer, booking, common, membership, nutrition, payment, shop, workout
```

## 7. Sau khi merge vào main: các thành viên khác cần làm gì
```bash
git checkout main && git pull
git checkout <nhanh-cua-ban>
git rebase main        # nếu conflict ở dòng import thì giữ import MỚI (có .admin/.shop/...)
```
