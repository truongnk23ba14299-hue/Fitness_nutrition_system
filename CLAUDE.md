# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

FitLife — gym / personal-training / nutrition / supplement-shop platform. Two apps in one repo:
- `backend/` — Spring Boot 3.3 REST API, Java 21, PostgreSQL, Flyway, stateless JWT.
- `frontend/` — React 18 + Vite 6 + Tailwind 3 SPA (plain JS/JSX, no TypeScript, no linter or test runner configured).

Four roles: `ADMIN`, `STAFF`, `TRAINER`, `CLIENT`. README.md has the full route matrix, demo accounts (all password `123456`), and the nutrition formulas (BMR/TDEE/macros) — consult it rather than duplicating. README's setup section is outdated: there is no `database/gym_db.sql` or `ddl-auto=update` (Flyway manages the schema, see below), a Maven wrapper does exist, registration is by email OTP rather than `register-phone`, and the route matrix predates the client hub pages.

Code comments, docs in `docs/`, and commit messages are often in Vietnamese; UI strings and seed data are English.

## Commands

Backend (run from `backend/` — relative `uploads/` and `application-local.properties` paths resolve from the working dir). Requires **JDK 21** (Lombok breaks on newer JDKs); check that `JAVA_HOME` points to one, since the default `java` may be newer. Use the Maven wrapper (`.\mvnw.cmd` in PowerShell):

```bash
./mvnw spring-boot:run                     # API on :8080
./mvnw -q compile
./mvnw test                                # unit + @WebMvcTest tests (surefire, *Test)
./mvnw verify                              # + integration tests (failsafe, *IT) + JaCoCo — needs Docker
./mvnw test -Dtest=OrderServiceTest        # single class
./mvnw test '-Dtest=OrderServiceTest$*#createOrder_emptyItems_400'   # single method inside a @Nested class
./mvnw verify '-Dit.test=OrderConcurrencyIT' '-Dtest=skip' '-Dsurefire.failIfNoSpecifiedTests=false'   # single IT
```

- Many test classes group methods in `@Nested` classes. For those, `-Dtest=Class#method` without `$*` matches nothing and still ends in BUILD SUCCESS, so check the `Tests run:` count.
- Keep the quotes: PowerShell splits unquoted dotted arguments such as `-Dit.test=...`.

JaCoCo report: `backend/target/site/jacoco/index.html`; target is ≥70% line coverage on `com.fitness.service*` (check is non-blocking, `jacoco.haltOnFailure=false`). CI (`.github/workflows/backend-ci.yml`) runs `./mvnw -B -ntp verify` on PRs touching `backend/**`.

Frontend (from `frontend/`):

```bash
npm install
npm run dev        # Vite dev server on :5175 (vite.config.js), not 5173 as README says
npm run build
```

`frontend/.env` (gitignored) must define `VITE_API_BASE_URL` (e.g. `http://localhost:8080`) — used by the axios client, image URL rewriting, and the `/uploads` dev proxy — and `VITE_GOOGLE_CLIENT_ID`.

## Backend architecture

Package `com.fitness`, layered `controller → service → repository → model`, with `controller/`, `service/`, `dto/` split into the same domain subpackages: `admin`, `auth`, `booking`, `common`, `membership`, `nutrition`, `payment`, `shop`, `staff`, `trainer`, `workout` (plus `service/scheduler`, `service/util`). Tests mirror the main package of the class under test. The move into subpackages is finished and merged, although `docs/BACKEND_RESTRUCTURE_TASKS.md` still shows some parts as not done.

- **Security** (`config/SecurityConfig.java`): two layers, and a request must pass both: URL prefix + HTTP method rules here, plus `@PreAuthorize` on many controllers and methods. Rules are first-match, and anything unmatched only requires login (`/api/orders/**`, for example, gets its role check solely from `@PreAuthorize`). When adding or opening an endpoint, check both layers (e.g. `/api/admin/**` is admin-only except for specific sub-paths also opened to STAFF; `/api/trainer/**` is TRAINER/ADMIN; `/api/staff/**`, `/api/checkins/**` are STAFF/ADMIN). `JwtAuthenticationFilter` + `JwtTokenProvider` handle tokens; `LoginRateLimiter`/`RegistrationRateLimiter` are in-memory. Roles are stored as strings, normally `ROLE_X`, but code also tolerates bare `X`. CORS currently allows every origin (hardcoded in `SecurityConfig` plus `@CrossOrigin("*")`); `app.cors.allowed-origins` is not read by any code.
- **Errors**: services throw `ResponseStatusException`, `ResourceNotFoundException`, or `CodedResponseException` (adds a machine-readable `code` like `PHONE_NOT_VERIFIED` that the frontend branches on). `GlobalExceptionHandler` shapes the response; the frontend reads `message` / `errors` via `getApiErrorMessage` in `services/api.js`.
- **Payments**: VietQR via SePay. `SePayPaymentService` is the hub: a `Payment` points at its source record through `refType` + `refId` (`ORDER` → `Order`; `ENROLLMENT` and `POS` → `PackageEnrollment`), and its code `FLORD<id>` / `FLPKG<id>` / `FLPOS<id>` is what gets matched in the transfer content. Payment creation returns a QR; SePay calls `POST /api/payments/webhook/sepay` (auth: `Authorization: Apikey <key>`). Every incoming transfer is logged as a `BankTransaction`; anomalies (`UNMATCHED`, `UNDERPAID`, `OVERPAID`, `DUPLICATE`, `LATE`) are flagged for admin reconciliation and must not throw, so SePay does not retry. `PaymentExpirationScheduler` (every minute) expires unpaid QRs; expiry and cancellation also cancel the source record and restore stock and voucher usage. `app.payment.dev-simulate-enabled` exposes a "simulate paid" path through the same matching code. `LifecycleMaintenanceScheduler` (every 30 min) separately expires enrollments, completes finished PT courses and cancels stale booking requests.
- **Idempotency & concurrency**: order and package-enrollment creation take an `Idempotency-Key` header (generated once per checkout by `frontend/src/utils/idempotency.js`); the same user + key returns the existing record/QR, and concurrent duplicates are resolved via a unique constraint. Products, orders, payments and trainers use pessimistic row locks (`...ForUpdate` repository methods); voucher usage uses atomic conditional UPDATEs (`incrementUsedCountIfAvailable`, where 0 rows updated means the voucher is used up). Preserve these when touching checkout code — the `*ConcurrencyIT` tests cover them.
- **Phone verification**: `User.phoneVerified` gates COD orders and gym check-in; staff verify at the front desk. Email OTP (`EmailOtpService`) is used for registration/password reset.
- **Check-in QR** is a short-lived HMAC token (`CheckInTokenService`, `app.checkin.*`).
- File uploads are stored under `backend/uploads/` and served at `/uploads/**`.

### Database / Flyway

`spring.jpa.hibernate.ddl-auto=validate` — entities must match the migrated schema. Migrations live in `backend/src/main/resources/db/migration`:
- Never edit a pushed `V*__*.sql`; add `V<next>__description.sql` instead. Keep entity changes and migrations in sync or startup fails validation.
- `FlywayConfig` sets `baselineOnMigrate=true`, `baselineVersion=2`: an empty DB gets V1 (schema) + V2 (seed); a legacy pre-Flyway DB runs the `beforeBaseline.sql` callback and is baselined at 2.
- Seed data (V2, later translated to English in V7/V8) provides the demo accounts.

### Configuration

`backend/src/main/resources/application.properties` is tracked and shared: it holds no secrets, only `${ENV_VAR:default}` placeholders (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `CORS_ALLOWED_ORIGINS`, `SEPAY_*`, `MAIL_*`, `GOOGLE_CLIENT_ID`, `PAYMENT_DEV_SIMULATE`, `CHECKIN_QR_SECRET`, ...). Per-machine values go in `backend/application-local.properties` (gitignored, template `backend/application-local.properties.example`), which `spring.config.import` loads and which overrides the shared file. Never put real credentials in `application.properties` (its line in `.gitignore` has no effect because the file is tracked). `app.mail.dev-log-only=true` prints OTPs to the log instead of sending email.

### Tests

- `*Test`: JUnit 5 + Mockito unit tests, or `@WebMvcTest` + MockMvc for controllers/security.
- `*IT`: `@SpringBootTest` (`@DataJpaTest` for repositories) + Testcontainers `postgres:16-alpine` via `@ServiceConnection`, each IT declaring its own container (no shared base class). Concurrency/locking tests must use real PostgreSQL (no H2) and must not be `@Transactional` at class level.
- Naming: `method_condition_expectedResult`. `docs/TEST_CHECKLIST.md` lists planned test cases by ID (e.g. ORD-10) referenced in test Javadoc.

## Frontend architecture

- `src/routes/AppRoutes.jsx` defines all routes; portals `/client/*`, `/trainer/*`, `/staff/*`, `/admin/*` are wrapped in `ProtectedRoute` (login) + `RoleRoute` (roles) and share `PortalLayout`; menu entries live in `components/layout/navConfig.js`. Pages are grouped by portal under `src/pages/`.
- Several client pages are tabs inside hub pages (`ClientTrainingPage`, `ClientNutritionPage`, `ClientAccountPage`) selected by `?tab=`. Their old URLs (`/client/my-bookings`, `/client/my-orders`, ...) are kept as `TabRedirect`s because backend notifications link to them.
- Global state is React Context only: `AuthContext` (JWT in `sessionStorage` only; leftover `localStorage` tokens are wiped on load), `CartContext`, `ToastContext`, `ConfirmContext`.
- All HTTP goes through the shared axios instance in `src/services/api.js`, wrapped by one domain module per area (`orderService.js`, `paymentService.js`, ...). It attaches the bearer token, keeps a 10s GET response cache keyed by token+URL+params with in-flight dedup (any non-GET clears the cache; pass `{ skipCache: true }` for data that must be fresh, such as polling), rewrites image URLs via `optimizePayloadImages`, and on 401 dispatches the `fitlife:auth-expired` event.
- Nutrition math (BMR/TDEE/macros/water) lives in `src/utils/nutritionCalc.js`; BMI is computed both there/in `progressService.js` and server-side in `ProgressService` — keep them consistent.
- Styling: Tailwind with custom `ink` (dark surfaces) and `brand` (orange) colors and fonts (Be Vietnam Pro / Barlow, Barlow Condensed for display) in `tailwind.config.js`; icons from `lucide-react`.
