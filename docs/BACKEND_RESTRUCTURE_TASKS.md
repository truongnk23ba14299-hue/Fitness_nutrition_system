# Phân chia nhiệm vụ: Tái cấu trúc thư mục Backend

> Mục tiêu: chia `controller/`, `service/`, `dto/` thành các folder con theo vai trò
> (admin, trainer, staff, auth, ...). **Chỉ di chuyển file, KHÔNG sửa logic.**
> URL API, database, frontend **không bị ảnh hưởng**.

---

## 1. Quy tắc chung (BẮT BUỘC đọc trước khi làm)

1. **Không ai sửa code backend khác trong thời gian refactor.** Tính năng đang làm dở thì commit/push
   trước, hoặc để sau khi refactor xong rồi rebase.
2. **Làm TUẦN TỰ theo thứ tự TV1 → TV7** (mục 3). Người sau chỉ bắt đầu khi người trước đã merge.
   Lý do: di chuyển 1 file sẽ làm đổi dòng `import` ở nhiều file khác, nếu làm song song sẽ conflict rất nhiều.
3. **Dùng IntelliJ để di chuyển:** chuột phải file → *Refactor → Move Class* (phím `F6`), nhập package mới.
   IntelliJ sẽ tự sửa `package` và `import` ở mọi file liên quan. **Không kéo thả bằng Finder.**
4. Chỉ di chuyển **đúng các file được giao**. Nếu IntelliJ báo lỗi thì báo nhóm, không tự ý chuyển file khác.
5. Test của class nào thì chuyển theo class đó (cùng package trong `src/test/java`).
6. Trước khi push phải chạy:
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
git checkout -b refactor/tvX-<phan-viec>       # ví dụ: refactor/tv1-admin-controller

# ... di chuyển file bằng IntelliJ (F6) ...

./mvnw -q compile && ./mvnw test
git add -A backend/
git commit -m "refactor(backend): move <phan-viec> into subpackages"
git push -u origin refactor/tvX-<phan-viec>
```
→ Tạo PR vào nhánh **`refactor/backend-structure`** (KHÔNG phải `main`), merge xong thì **nhắn nhóm cho người tiếp theo**.

Cuối cùng TV7 tạo PR `refactor/backend-structure` → `main`.

Đường dẫn gốc: `backend/src/main/java/com/fitness/` (gọi tắt là `com.fitness`)

---

## 3. Phân công

### TV1: Controller Admin
**Bước 0 (chỉ TV1 làm):** tạo nhánh chung từ `main` rồi push:
```bash
git checkout main && git pull
git checkout -b refactor/backend-structure
git push -u origin refactor/backend-structure
```

Chuyển 11 file từ `controller/` → `com.fitness.controller.admin`:
- [ ] AdminBankTransactionController
- [ ] AdminBookingController
- [ ] AdminOrderController
- [ ] AdminPackageController
- [ ] AdminPackageEnrollmentController
- [ ] AdminProductController
- [ ] AdminReportController
- [ ] AdminSettingsController
- [ ] AdminTrainerController
- [ ] AdminUserController
- [ ] AdminVoucherController

---

### TV2: Service Admin (+ test)
Chuyển 6 file từ `service/` → `com.fitness.service.admin`:
- [ ] AdminOrderService
- [ ] AdminPackageService
- [ ] AdminProductService
- [ ] AdminReportService
- [ ] AdminSettingsService
- [ ] AdminVoucherService

Test (`src/test/java/com/fitness/service/` → `com.fitness.service.admin`):
- [ ] AdminOrderServiceTest
- [ ] AdminProductServiceTest
- [ ] AdminVoucherServiceTest
- [ ] AdminOrderConcurrencyIT
- [ ] AdminProductConcurrencyIT

**Thêm:** sửa `backend/pom.xml` (plugin JaCoCo, rule `check-service-coverage`):
```xml
<include>com.fitness.service</include>
```
đổi thành
```xml
<include>com.fitness.service*</include>
```
để các folder con của `service` vẫn được kiểm tra coverage.

---

### TV3: DTO Admin
Chuyển 19 file từ `dto/` → `com.fitness.dto.admin`:
- [ ] AdminDashboardSummaryResponse
- [ ] AdminEnrollmentReportResponse
- [ ] AdminOrderItemResponse
- [ ] AdminOrderResponse
- [ ] AdminPackageResponse
- [ ] AdminProductResponse
- [ ] AdminUpdateUserRequest
- [ ] BankTransactionResponse
- [ ] CreatePackageRequest
- [ ] CreateVoucherRequest
- [ ] ResolveBankTransactionRequest
- [ ] RevenueReportResponse
- [ ] UpdateEnrollmentStatusRequest
- [ ] UpdateOrderStatusRequest
- [ ] UpdateStockRequest
- [ ] UpdateTrainerStatusRequest
- [ ] UpdateUserStatusRequest
- [ ] UpdateVoucherRequest
- [ ] UserManagementResponse

⚠️ **Giữ nguyên ở `dto/`:** `PackageStatisticsResponse`, `UpdatePackageRequest`
(dùng bởi `PackageController` phía public).

⚠️ `AdminProductController` đang viết tên đầy đủ `com.fitness.dto.UpdateStockRequest` ngay trong code
(không dùng import). Kiểm tra lại xem IntelliJ đã sửa dòng này chưa.

---

### TV4: Trainer
Controller (`controller/` → `com.fitness.controller.trainer`):
- [ ] TrainerBookingController
- [ ] TrainerClientController
- [ ] TrainerNutritionPlanController
- [ ] TrainerProfileController
- [ ] TrainerWorkoutPlanController

Service (`service/` → `com.fitness.service.trainer`):
- [ ] TrainerBookingService
- [ ] TrainerClientService
- [ ] TrainerProfileService

Test (→ `com.fitness.service.trainer`):
- [ ] TrainerClientServiceTest
- [ ] TrainerProfileServiceTest

⚠️ **KHÔNG chuyển:** `TrainerController`, `TrainerService`, `TrainerRelationshipService`
(vì admin và các service phía member cũng dùng chung).

---

### TV5: Staff
Controller (`controller/` → `com.fitness.controller.staff`):
- [ ] StaffMemberController
- [ ] StaffPosController
- [ ] CheckInController

Service (`service/` → `com.fitness.service.staff`):
- [ ] StaffMemberService
- [ ] StaffPosService
- [ ] TempPasswords   ← **phải chuyển cùng 2 file trên** (class package-private, chỉ 2 service này dùng)

DTO (`dto/` → `com.fitness.dto.staff`):
- [ ] MemberLookupResponse
- [ ] PosSaleRequest
- [ ] PosSaleResponse
- [ ] StaffResetPasswordResponse

---

### TV6: Auth
Controller (`controller/` → `com.fitness.controller.auth`):
- [ ] LoginController
- [ ] RegisterController

Service (`service/` → `com.fitness.service.auth`):
- [ ] LoginService
- [ ] RegisterService
- [ ] GoogleAuthService
- [ ] CustomUserDetailsService

DTO (`dto/` → `com.fitness.dto.auth`):
- [ ] LoginRequest
- [ ] LoginResponse
- [ ] GoogleLoginRequest
- [ ] GoogleUserInfo
- [ ] PhoneRegisterRequest

Test (→ `com.fitness.service.auth`):
- [ ] LoginServiceTest
- [ ] RegisterServiceTest
- [ ] RegisterServiceIT
- [ ] GoogleAuthServiceTest

⚠️ **Giữ nguyên ở `dto/`:** `SetPasswordRequest`, `ChangePasswordRequest` (dùng bởi `UserController`).
⚠️ `RegisterService` đang viết tên đầy đủ `com.fitness.config.JwtTokenProvider` ngay trong code. `config` không đổi nên vẫn đúng.

---

### TV7: Payment, Scheduler, Util, Exception + kiểm tra cuối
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

Test, chuyển theo package tương ứng:
- [ ] PaymentServiceTest, SePayPaymentServiceTest, SePayPaymentConcurrencyIT, ReconciliationServiceTest → `service.payment`
- [ ] PaymentExpirationSchedulerTest → `service.scheduler`
- [ ] IdempotencyKeysTest, PhoneNumbersTest → `service.util`

⚠️ `OrderController` và `PackageEnrollmentController` đang viết tên đầy đủ `com.fitness.service.IdempotencyKeys`
ngay trong code. Kiểm tra IntelliJ đã sửa thành `com.fitness.service.util.IdempotencyKeys` chưa.

**Đổi tên folder `Exception` → `exception`** (chuẩn Java, package viết thường):
dùng IntelliJ *Refactor → Rename* trên package. Nếu làm bằng git trên macOS thì phải làm 2 bước
(vì macOS không phân biệt hoa/thường):
```bash
git mv backend/src/main/java/com/fitness/Exception backend/src/main/java/com/fitness/exception_tmp
git mv backend/src/main/java/com/fitness/exception_tmp backend/src/main/java/com/fitness/exception
```
rồi sửa các dòng `package`/`import` `com.fitness.Exception` thành `com.fitness.exception`.

**Kiểm tra cuối cùng:**
- [ ] `./mvnw verify` chạy hết (cần bật Docker cho các test `*IT`)
- [ ] Chạy app, đăng nhập bằng admin/trainer/staff/member, mở thử vài trang của mỗi vai trò
- [ ] Tạo PR `refactor/backend-structure` → `main`, báo cả nhóm merge xong thì **rebase các nhánh đang làm**

---

## 4. Những phần GIỮ NGUYÊN (không ai động vào)
- `config/`, `model/`, `repository/`
- Các controller/service/dto còn lại ở folder gốc (dùng chung cho member/public)
- `FitnessApplication.java` phải ở **`com.fitness`** (nếu chuyển đi thì Spring sẽ không quét thấy các class)
- `src/main/resources/` (properties, Flyway migration)

## 5. Cấu trúc sau khi hoàn thành
```
com.fitness
├── FitnessApplication.java
├── config/  model/  repository/  exception/
├── controller/  {admin, trainer, staff, auth} + controller dùng chung
├── service/     {admin, trainer, staff, auth, payment, scheduler, util} + service dùng chung
└── dto/         {admin, staff, auth} + dto dùng chung
```

## 6. Sau khi merge: các thành viên khác cần làm gì
```bash
git checkout main && git pull
git checkout <nhanh-cua-ban>
git rebase main        # nếu conflict ở dòng import thì giữ import MỚI (có .admin/.trainer/...)
```
