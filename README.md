# FitLife — Fitness & Nutrition Management System

FitLife is a full-stack gym, personal training, nutrition coaching, and supplement e-commerce platform. It combines a **Spring Boot 3.3 REST API** (`backend/`), a **PostgreSQL** database whose schema and sample data are managed by **Flyway**, and a **React 18 + Vite 6 + Tailwind CSS 3** single-page application (`frontend/`).

**Contents:** [Features](#1-key-features) · [Tech stack & structure](#2-tech-stack--project-structure) · [Getting started](#3-getting-started) · [Configuration](#4-configuration-reference) · [Testing & CI](#5-testing--ci) · [Production](#6-production-deployment) · [Demo accounts](#7-demo-accounts) · [Routes](#8-frontend-routes--screen-matrix) · [API & security](#9-api--security-overview) · [Nutrition science](#10-scientific-basis--nutrition-calculation-methodology)

---

## 1. Key Features

- **Role-Based Portals**: Four roles (`ADMIN`, `STAFF`, `TRAINER`, `CLIENT`) protected by stateless JWT authentication, URL-level and method-level authorization, and frontend route guards.
- **Authentication & Identity**:
  - Sign in with email, username, or phone number (stateless JWT via `jjwt`).
  - Two-step **email-OTP registration** (`POST /api/auth/register/request-otp` → `/verify-otp`) with disposable-email blocking, resend cool-down, attempt limits, and per-IP rate limiting.
  - **Forgot password** via email OTP (`/api/auth/forgot-password/request-otp` → `/reset`).
  - Google OAuth 2.0 sign-in (`POST /api/auth/google`).
  - Login brute-force protection (per-IP failure window).
  - Front-desk phone verification (`phoneVerified`), required before placing Cash-on-Delivery (COD) orders or checking in at the gym.
- **Memberships & Personal Training**:
  - Membership packages (daily pass, 1/6/12-month), enrollments, trainer selection, trainer reviews, and notifications.
  - PT booking with trainer-schedule overlap and capacity checks (serialized by a row lock on the trainer).
  - `LifecycleMaintenanceScheduler` (every 30 min) expires overdue memberships, completes finished PT courses, and cancels stale `PENDING` bookings.
- **Payments & Vouchers**:
  - VietQR bank transfer via **SePay webhook** (`POST /api/payments/webhook/sepay`), idempotent (unique gateway transaction id + row locks against concurrent webhooks).
  - `PaymentExpirationScheduler` (every minute) expires unpaid QR codes; optional dev payment simulation (`app.payment.dev-simulate-enabled`).
  - Discount vouchers with usage limits and admin bank-transaction reconciliation.
- **Coaching & Nutrition**:
  - Trainer-built weekly workout plans and nutrition plans.
  - Healthy meal library, daily calorie/workout diary, body-measurement & BMI progress tracking, nutrition target calculator, and two-way client–trainer consultations.
- **Front Desk & Operations**:
  - **Dynamic QR check-in** (HMAC-SHA256-signed token, 60 s lifetime), desk POS for walk-in passes, memberships, and products, PT booking management, member lookup/phone verification, and a contact-lead API (`/api/leads`).
- **E-Commerce & Media**:
  - Supplement and gear catalog, shopping cart, checkout, order lifecycle (`PENDING` → `CONFIRMED` → `SHIPPING` → `COMPLETED`), transactional stock handling (pessimistic locks), and image uploads served from `/uploads/**` (validated by file signature, not just extension).

---

## 2. Tech Stack & Project Structure

### Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot 3.3.5, Spring Security 6 (stateless JWT via `jjwt` 0.12.6, BCrypt), Spring Data JPA / Hibernate, **Flyway**, PostgreSQL, Google API Client (`2.9.2`), Spring Mail, Lombok, Spring Boot Actuator, Maven (wrapper included) |
| **Testing** | JUnit 5, Mockito, Spring Security Test, **Testcontainers** (PostgreSQL), JaCoCo, GitHub Actions |
| **Frontend** | React 18 (`18.3.1`), Vite 6 (`6.0.1`), Tailwind CSS 3 (`3.4.15`), React Router DOM v6 (`6.28.0`), Axios (`1.7.0` with a 10 s in-memory GET cache & in-flight request deduplication), Lucide React, `@react-oauth/google`, `qrcode.react`, `jsqr` |
| **Runtime** | Docker Compose: PostgreSQL 16, Spring Boot (JRE 21), nginx (serves the SPA and proxies `/api`, `/uploads`) |
| **UI Design** | Responsive layout across desktop, tablet, and mobile; dark `ink` (`#111418`) surfaces, energetic orange `brand` (`#F97316`) accents, `zinc` neutrals, `Barlow` and `Barlow Condensed` typography |

### Directory Structure

```text
Fitness_nutrition_system/
├── backend/                              # Spring Boot REST API (Maven, Java 21)
│   ├── Dockerfile
│   ├── mvnw, mvnw.cmd                    # Maven Wrapper — no global Maven needed
│   ├── application-local.properties.example   # copy -> application-local.properties (git-ignored)
│   └── src/
│       ├── main/java/com/fitness/
│       │   ├── config/                   # SecurityConfig (+CORS), JWT filter/provider, rate limiters, FlywayConfig, payment props
│       │   ├── controller/               # REST controllers grouped by area: admin, auth, booking, common, membership,
│       │   │                             #   nutrition, payment, shop, staff, trainer, workout
│       │   ├── dto/                      # Request/response DTOs (same grouping)
│       │   ├── exception/                # GlobalExceptionHandler & coded exceptions
│       │   ├── model/                    # JPA @Entity classes (29 tables)
│       │   ├── repository/               # Spring Data JPA repositories
│       │   └── service/                  # Business logic by domain (+ scheduler/)
│       ├── main/resources/
│       │   ├── application.properties          # committed defaults + ${ENV_VAR:default} placeholders, no secrets
│       │   ├── application-prod.properties     # production profile (strict, fail-fast)
│       │   └── db/migration/                   # Flyway: V1 schema, V2 seed data, V3+ incremental changes
│       └── test/                         # Unit tests (*Test) and Testcontainers integration tests (*IT)
├── frontend/                             # React + Vite SPA
│   ├── Dockerfile, nginx.conf
│   ├── .env.example                      # copy -> .env (git-ignored)
│   └── src/
│       ├── components/                   # Shared UI, charts, layouts, route guards, auth components
│       ├── context/                      # AuthContext, CartContext, ToastContext, ConfirmContext
│       ├── pages/                        # public, auth, client, trainer, staff, admin, common
│       ├── routes/AppRoutes.jsx          # Central route definitions
│       ├── services/                     # Axios client & domain API modules
│       └── utils/                        # Image helpers, nutrition calculator, ...
├── docs/                                 # Team documents (test checklist, backend restructure plan)
├── .github/workflows/backend-ci.yml      # CI: build + unit/integration tests + JaCoCo
├── docker-compose.yml                    # db + backend + frontend
├── .env.example                          # copy -> .env (git-ignored), read by docker compose
└── README.md
```

---

## 3. Getting Started

There are two ways to run the project: **with Docker** (fastest — nothing to install except Docker) or **manually** (better for hot-reload development).

### Option A — Run with Docker

Requires only **Docker Desktop** (or Docker Engine + the Compose plugin). No JDK, Maven, Node.js or PostgreSQL needed.

```bash
git clone <repo-url> && cd Fitness_nutrition_system
cp .env.example .env            # Windows CMD: copy .env.example .env
docker compose up --build       # first run takes a few minutes (image download + build)
```

Open **http://localhost:8088** and sign in with a [demo account](#7-demo-accounts) (e.g. `caotuan@gmail.com` / `123456`). Flyway creates the schema and seeds sample data on the first start, so there is no database to set up by hand.

| Service | Image / build | Host port | Purpose |
| :--- | :--- | :--- | :--- |
| `frontend` | `frontend/Dockerfile` (Node build → nginx) | `8088` | Serves the SPA and proxies `/api` and `/uploads` to the backend (same origin, so no CORS setup) |
| `backend` | `backend/Dockerfile` (JDK 21 build → JRE 21) | `8080` (localhost only) | Spring Boot API — handy for Postman/curl |
| `db` | `postgres:16-alpine` | `5433` (localhost only) | PostgreSQL (`gym_db`, user/password `postgres`) — handy for DBeaver/psql |

Data lives in two named volumes: `pgdata` (database) and `uploads` (uploaded images).

| Task | Command |
| :--- | :--- |
| Run in background | `docker compose up -d` |
| Follow backend logs | `docker compose logs -f backend` |
| Stop, keep data | `docker compose down` |
| Stop and **delete** the database and uploads | `docker compose down -v` |
| Rebuild after pulling new code | `docker compose up --build` |
| Rebuild only the backend | `docker compose up -d --build backend` |

Docker settings come from `.env` (git-ignored; `.env.example` is the shared template). Defaults work out of the box; see [Configuration](#4-configuration-reference) for OTP email, Google sign-in and SePay payments.

**Docker notes**

- Variables used by the **backend** apply with `docker compose up -d`; variables baked into the **frontend** (`GOOGLE_CLIENT_ID`) need `docker compose up -d --build`.
- The Docker frontend is a production build, so the `[DEV ADMIN] Simulate SePay payment received` button is **not shown**. While `PAYMENT_DEV_SIMULATE=true`, simulate a payment as an admin with `POST /api/payments/dev/simulate-paid/{paymentCode}` and a Bearer token.
- For hot-reload development, run only the database in Docker (`docker compose up -d db`), then start the backend and frontend as in Option B and point the datasource at `jdbc:postgresql://localhost:5433/gym_db`.

| Symptom | Fix |
| :--- | :--- |
| `Cannot connect to the Docker daemon` | Start Docker Desktop and wait until it is running |
| `port is already allocated` | Change the matching `*_PORT` in `.env` |
| Code changes do not show up | Add `--build` — images are not rebuilt automatically |
| Reset to a clean database | `docker compose down -v`, then `docker compose up --build` |
| Google popup shows `origin_mismatch` | Add your site origin (`http://localhost:<WEB_PORT>`) to the Google OAuth client |

### Option B — Run manually (without Docker)

**Prerequisites**

- **JDK 21** — `JAVA_HOME` must point to JDK 21 (Lombok fails to compile on newer JDKs such as 25/26)
- **Node.js 18+** and **npm**
- **PostgreSQL** on port `5432`
- *Maven is not required* — the repository ships the Maven Wrapper (`./mvnw`, `mvnw.cmd` on Windows)
- *Docker is only needed to run the integration tests* (see [Testing](#5-testing--ci))

**Step 1 — Create an empty database**

```sql
CREATE DATABASE gym_db;
```

No SQL script has to be run by hand: on the first start, **Flyway** (`backend/src/main/resources/db/migration`) creates all 29 tables and inserts the sample data (migrations `V1`–`V8`). An existing database that was created by an older `ddl-auto`/SQL-script setup is baselined automatically and keeps its data.

**Step 2 — Configure the backend (per machine)**

`backend/src/main/resources/application.properties` is committed and contains only safe defaults plus `${ENV_VAR:default}` placeholders. **Never put passwords in it.** Put your own settings in `backend/application-local.properties` (git-ignored, loaded automatically, overrides the defaults):

```bash
cp backend/application-local.properties.example backend/application-local.properties   # Windows: copy ...
```

At minimum set your database credentials:

```properties
spring.datasource.url=jdbc:postgresql://localhost:5432/gym_db
spring.datasource.username=postgres
spring.datasource.password=<your-postgres-password>
app.mail.dev-log-only=true      # OTP codes are printed to the console instead of being emailed
```

Alternatively export environment variables (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, …) — see [Configuration](#4-configuration-reference).

**Step 3 — Start the backend**

```bash
cd backend
./mvnw spring-boot:run          # Windows: mvnw.cmd spring-boot:run
```

Run it from `backend/` (or set the IDE working directory to `backend/`) so the relative `uploads/` folder resolves. The API listens on **http://localhost:8080**. To build a JAR: `./mvnw clean package`.

To reset the data, drop and recreate `gym_db` and start the backend again.

**Step 4 — Start the frontend**

```bash
cd frontend
cp .env.example .env            # then edit if needed
npm install
npm run dev
```

`frontend/.env` must contain `VITE_API_BASE_URL=http://localhost:8080` (the API address) and, optionally, `VITE_GOOGLE_CLIENT_ID` (add `http://localhost:5175` to the client's *Authorized JavaScript origins*). Open **http://localhost:5175**. The default CORS allow-list already contains `http://localhost:5173` and `http://localhost:5175`.

- Production build: `npm run build` (output in `frontend/dist/`).

---

## 4. Configuration Reference

All backend settings are defined in `application.properties` with environment-variable overrides. Use `backend/application-local.properties` for local development, `.env` for Docker, or real environment variables on a server.

| Area | Environment variable | Default | Notes |
| :--- | :--- | :--- | :--- |
| Server | `SERVER_PORT` | `8080` | |
| Database | `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | `jdbc:postgresql://localhost:5432/gym_db`, `postgres`, `postgres` | Schema is managed by Flyway; Hibernate runs with `ddl-auto=validate` |
| Logging | `SHOW_SQL` | `true` | Set `false` in production |
| JWT | `JWT_SECRET`, `JWT_EXPIRATION_MS` | *(empty → random key per start)*, `86400000` (24 h) | Secret must be ≥ 32 bytes: `openssl rand -base64 48`. A random key invalidates all tokens on every restart |
| CORS | `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,…:5175` (+ `127.0.0.1`) | Comma-separated; patterns such as `https://*.example.com` are allowed. This is the **only** CORS configuration (no `@CrossOrigin` on controllers) |
| Uploads | `UPLOAD_DIR` | `uploads` | Point to a persistent volume in production. Max file size 10 MB; JPEG/PNG/GIF/WebP only |
| Email / OTP | `MAIL_DEV_LOG_ONLY`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_FROM_NAME` | `false`, Gmail SMTP | With `MAIL_DEV_LOG_ONLY=true` (or no SMTP credentials) OTPs are printed in the backend log (`grep "DEV MAIL"`). `MAIL_PASSWORD` is a Gmail **App Password**, not the account password |
| OTP policy | `OTP_EXPIRE_MINUTES`, `OTP_RESEND_COOLDOWN_SECONDS`, `OTP_MAX_ATTEMPTS`, `OTP_MAX_RESENDS_PER_HOUR` | `10`, `60`, `5`, `5` | |
| Rate limits | `REGISTER_LIMIT_PER_HOUR`, `OTP_VERIFY_LIMIT_PER_HOUR`, `LOGIN_MAX_FAILURES`, `LOGIN_WINDOW_MINUTES` | `5`, `20`, `10`, `15` | Per client IP, kept in memory |
| Google sign-in | `GOOGLE_CLIENT_ID` | *(empty)* | Web client ID; the frontend needs the same value in `VITE_GOOGLE_CLIENT_ID` |
| QR check-in | `CHECKIN_QR_SECRET`, `CHECKIN_QR_TTL_SECONDS` | *(empty → random key)*, `60` | Secret ≥ 32 bytes |
| VietQR / SePay | `SEPAY_BANK_CODE`, `SEPAY_BANK_NAME`, `SEPAY_ACCOUNT_NUMBER`, `SEPAY_ACCOUNT_NAME`, `SEPAY_WEBHOOK_API_KEY` | `MBBank`, … | Configure the SePay webhook (auth type *API Key*) to `https://<public-host>/api/payments/webhook/sepay`. SePay cannot reach `localhost` — use a tunnel (ngrok / cloudflared) when testing |
| Payments | `PAYMENT_QR_EXPIRE_MINUTES`, `PAYMENT_DEV_SIMULATE` | `10`, `true` | **Set `PAYMENT_DEV_SIMULATE=false` in production** |

---

## 5. Testing & CI

```bash
cd backend
export JAVA_HOME=$(/usr/libexec/java_home -v 21)   # macOS example; any JDK 21 works

./mvnw test       # unit tests only (JUnit 5 + Mockito) — no Docker needed
./mvnw verify     # unit + integration tests (*IT, Testcontainers PostgreSQL) + JaCoCo — Docker must be running
./mvnw verify -Dit.test=SePayPaymentConcurrencyIT    # a single integration test
```

- Integration tests start a throw-away `postgres:16-alpine` container, so Docker must be running. With Docker 29+ the project uses Testcontainers ≥ 1.21.4 (already configured).
- Coverage report: `backend/target/site/jacoco/index.html`.
- **CI**: `.github/workflows/backend-ci.yml` runs `./mvnw verify` and publishes the JaCoCo report for pull requests and pushes to `main` that touch `backend/**`.
- Test plan and per-person assignments: [`docs/TEST_CHECKLIST.md`](docs/TEST_CHECKLIST.md). Backend package-restructure notes: [`docs/BACKEND_RESTRUCTURE_TASKS.md`](docs/BACKEND_RESTRUCTURE_TASKS.md).

---

## 6. Production Deployment

Run the backend with `SPRING_PROFILES_ACTIVE=prod` (see `application-prod.properties`). The profile turns off SQL logging, payment simulation and dev mail logging, and **refuses to start** unless these are set:

| Variable | Requirement |
| :--- | :--- |
| `JWT_SECRET` | at least 32 bytes |
| `CHECKIN_QR_SECRET` | at least 32 bytes |
| `CORS_ALLOWED_ORIGINS` | exact frontend origin(s), e.g. `https://fitlife.example.com` |
| `SEPAY_WEBHOOK_API_KEY` | the key configured in the SePay dashboard |

Also configure `DB_*`, mail (`MAIL_*`), Google (`GOOGLE_CLIENT_ID`) and SePay (`SEPAY_*`) values, and mount a persistent volume for `UPLOAD_DIR`.

With Docker Compose, put the same values in `.env` and set `SPRING_PROFILES_ACTIVE=prod`. Notes for a real server:

- Serve everything behind HTTPS (reverse proxy / load balancer). The bundled nginx already forwards `X-Forwarded-For`, and the backend runs with `SERVER_FORWARD_HEADERS_STRATEGY=native` so rate limiting uses the real client IP.
- Login/registration rate-limit counters are kept in memory, so they are per instance. Run a **single backend instance**, or move that state to a shared store before scaling out (`JWT_SECRET` and `CHECKIN_QR_SECRET` are shared across instances as long as they are set explicitly).
- Change the seeded demo passwords (`123456`) before exposing the system.
- Back up the `pgdata` volume (or your managed database) regularly.

---

## 7. Demo Accounts

You can sign in with **email**, **username**, or **phone number** (or via **Google OAuth**). All seeded accounts share the password `123456`:

| Role | Email | Username | Phone | Password | Permissions & Scope |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin** (`ROLE_ADMIN`) | `admin@gym.com` | `admin` | `0988111222` | `123456` | Full system administration: users, trainers, packages, enrollments, equipment, products, orders, bank reconciliation, reports, settings |
| **Staff / Receptionist** (`ROLE_STAFF`) | `staff@gym.com` | `staff` | `0933221100` | `123456` | Member QR check-in, phone verification, walk-in POS sales, booking management, member lookup |
| **Personal Trainer** (`ROLE_TRAINER`) | `pt_hoang@gym.com` | `pt_hoang` | `0912345678` | `123456` | Teaching schedule, assigned clients, workout & nutrition builders, client consultations, session attendance |
| **VIP Member** (`ROLE_CLIENT`) | `caotuan@gmail.com` | `caotuan` | `0977889900` | `123456` | Active 12-month VIP membership with PT sessions, bookings, workout/nutrition plans, supplement orders, diary & progress tracking |
| **Standard Member** (`ROLE_CLIENT`) | `minhduc@gmail.com` | `minhduc` | `0966554433` | `123456` | Active 1-month membership, profile management, and fitness tracking |

> Additional seeded trainer accounts (password `123456`): `pt_mai@gym.com` (`pt_mai`), `pt_cuong@gym.com` (`pt_cuong`), and `pt_dang@gym.com` (`pt_dang`).

---

## 8. Frontend Routes & Screen Matrix

51 screens, plus 9 legacy URLs that redirect into tabbed pages. All routes are defined in [`frontend/src/routes/AppRoutes.jsx`](frontend/src/routes/AppRoutes.jsx).

### Public & Auth (`MainLayout` — 14 routes)

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 1 | Home | `/` | Landing page showcasing gym facilities, featured packages, trainers, and equipment |
| 2 | About Us | `/about` | Brand story, facilities overview, and training philosophy |
| 3 | Packages List | `/packages` | Membership catalog (Daily Pass, 1-month, 6-month, 12-month VIP) |
| 4 | Package Detail | `/packages/:id` | Benefits, duration, included PT sessions, and enrollment action |
| 5 | Equipment Library | `/equipments` | Gym equipment catalog with muscle-group filters and usage guides |
| 6 | Equipment Detail | `/equipments/:id` | Equipment details, target muscle groups, and tutorial video |
| 7 | Trainers Directory | `/trainers` | Personal trainer directory with specialty filtering |
| 8 | Trainer Detail | `/trainers/:id` | Coach bio, experience, specialty, ratings, and reviews |
| 9 | Supplement Shop | `/products` | Supplements and fitness gear catalog |
| 10 | Product Detail | `/products/:id` | Product details, stock status, and add-to-cart action |
| 11 | Cart & Checkout | `/cart` | Shopping cart, delivery details, voucher application, and order checkout |
| 12 | Sign In | `/login` | JWT login (phone, email, or username) and Google OAuth sign-in |
| 13 | Sign Up | `/register` | Two-step registration with email OTP verification |
| 14 | Forgot Password | `/forgot-password` | Password reset with an email OTP |

### Client / Member Portal (`/client/*` — 11 routes)

Some pages are tabbed hubs; the tab is selected with the `?tab=` query parameter.

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 15 | Client Dashboard | `/client/dashboard` | Overview of active membership, upcoming PT bookings, and BMI metrics |
| 16 | Profile | `/client/profile` | Personal details, height/weight updates, and live BMI calculation |
| 17 | Training Hub | `/client/training` | Tabs: **Book PT** (`book-pt`), **My bookings** (`my-bookings`), **Body progress** (`progress`, weight/BMI/InBody trends) |
| 18 | Nutrition Hub | `/client/nutrition` | Tabs: **Calorie diary** (`diary`), **Meal library** (`meals`) |
| 19 | Account Hub | `/client/account` | Tabs: **Packages & QR code** (`packages`, includes the check-in QR), **Orders** (`orders`), **Payment history** (`payments`), **Change password** (`password`) |
| 20 | Package Checkout | `/client/checkout` | Select a personal trainer, apply a voucher, and pay via VietQR or cash |
| 21 | Workout Plan | `/client/workout-plan` | Weekly personalized workout routines assigned by a trainer |
| 22 | Nutrition Plan | `/client/nutrition-plan` | Assigned meal plans and daily macro targets |
| 23 | Consultation | `/client/consultation` | Two-way nutrition and training messaging with the assigned trainer |
| 24 | Notifications | `/client/notifications` | Alerts for bookings, orders, memberships, and trainer updates |
| 25 | Change Password | `/client/settings` | Account password management |

Legacy URLs kept for old links/bookmarks (they redirect, they are not separate screens):

| Legacy route | Redirects to |
| :--- | :--- |
| `/client/my-packages` | `/client/account?tab=packages` |
| `/client/my-orders` | `/client/account?tab=orders` |
| `/client/payment-history` | `/client/account?tab=payments` |
| `/client/book-pt` | `/client/training?tab=book-pt` |
| `/client/my-bookings` | `/client/training?tab=my-bookings` |
| `/client/progress` | `/client/training?tab=progress` |
| `/client/meals` | `/client/nutrition?tab=meals` |
| `/client/diary` | `/client/nutrition?tab=diary` |
| `/client/consultations` | `/client/consultation` |

### Trainer / Coach Portal (`/trainer/*` — 8 routes)

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 26 | Trainer Dashboard | `/trainer/dashboard` | Weekly session overview, active client count, and rating summary |
| 27 | My Schedule | `/trainer/schedule` | Teaching calendar and blocked availability slots |
| 28 | My Clients | `/trainer/clients` | Assigned clients with body metrics, goals, and progress summaries |
| 29 | Workout Builder | `/trainer/workout-builder` | Create and customize weekly workout plans for assigned clients |
| 30 | Nutrition Builder | `/trainer/nutrition-builder` | Design meal plans and calorie/macro targets per client |
| 31 | Consultations | `/trainer/consultations` | Review and reply to client nutrition and fitness questions |
| 32 | Session Management | `/trainer/sessions` | Confirm and mark PT sessions as completed or manage attendance |
| 33 | Trainer Profile | `/trainer/profile` | Update bio, specialty, years of experience, and avatar |

### Staff / Receptionist Portal (`/staff/*` — 5 routes)

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 34 | Staff Dashboard | `/staff/dashboard` | Shift summary: today's check-ins, pending bookings, and desk activity |
| 35 | Member Check-in | `/staff/check-in` | QR scanner and phone/email lookup to validate active memberships on entry |
| 36 | Booking Management | `/staff/bookings` | Confirm, reschedule, or cancel PT session bookings |
| 37 | Desk POS | `/staff/pos` | Walk-in daily pass, membership enrollment, and product sales at the counter |
| 38 | Member Lookup | `/staff/lookup` | Fast member lookup, phone verification, and phone number reclaim actions |

### Admin Portal (`/admin/*` — 11 routes)

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 39 | Admin Dashboard | `/admin/dashboard` | Revenue overview, membership growth, orders, and operational KPIs |
| 40 | User Management | `/admin/users` | Filter users by role and activate or disable accounts |
| 41 | Trainer Management | `/admin/trainers` | Create, edit, and manage gym personal trainers |
| 42 | Package Management | `/admin/packages` | Manage membership packages and daily passes |
| 43 | Enrollment Management | `/admin/package-enrollments` | Monitor, approve, or cancel membership enrollments |
| 44 | Equipment Management | `/admin/equipments` | Manage gym equipment entries, images, muscle groups, and guides |
| 45 | Product Management | `/admin/products` | Manage supplement/gear inventory, pricing, and stock levels |
| 46 | Order Management | `/admin/orders` | Process orders through `PENDING` → `CONFIRMED` → `SHIPPING` → `COMPLETED` |
| 47 | Bank Reconciliation | `/admin/reconciliation` | Reconcile VietQR / SePay bank transactions against system payments |
| 48 | Reports & Analytics | `/admin/reports` | Monthly revenue breakdowns and business analytics |
| 49 | System Settings | `/admin/settings` | Configure system parameters, voucher codes, and policies |

### Common System Pages (2 routes)

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 50 | Access Denied | `/403` | Role guard fallback when a user lacks permission for a route |
| 51 | Not Found | `/404` | Fallback page; any unknown URL redirects here |

> **Role access**: `/client/*` — `CLIENT`, `ADMIN`; `/trainer/*` — `TRAINER`, `ADMIN`; `/staff/*` — `STAFF`, `ADMIN`; `/admin/*` — `ADMIN`. The contact-lead API exists (`/api/leads`), but there is currently no routed UI for it.

---

## 9. API & Security Overview

Access control is configured by URL prefix in [`SecurityConfig.java`](backend/src/main/java/com/fitness/config/SecurityConfig.java), with additional `@PreAuthorize` checks on sensitive methods. Sessions are stateless; passwords use BCrypt; unauthenticated calls to protected URLs get a JSON `401`.

- **Public Endpoints**:
  - Auth (`POST`): `/api/auth/register/request-otp`, `/api/auth/register/verify-otp`, `/api/auth/forgot-password/request-otp`, `/api/auth/forgot-password/reset`, `/api/auth/login`, `/api/auth/google`
  - Catalog & Marketing (`GET`): `/api/packages/**`, `/api/equipments/**`, `/api/products/**`, `/api/product/**`, `/api/trainers/**`, `/api/vouchers/**`
  - Public Actions (`POST`): `/api/vouchers/validate`, `/api/leads`
  - Payment Webhook: `POST /api/payments/webhook/sepay` (validated by the `Authorization: Apikey <key>` header)
  - Static Uploads: `/uploads/**`
- **Authenticated Endpoints** (valid JWT required):
  - `/api/auth/me`, `/api/users/**`, `/api/package-enrollments/**`, `/api/bookings/**`, `/api/payments/**`, `GET /api/meals/**`, `POST /api/files/upload`
  - Member & Coaching: `/api/nutrition-plans/**` (`CLIENT`, `ADMIN`), `/api/consultations/**` (`CLIENT`, `TRAINER`, `ADMIN`), plus orders, workout plans, diary, progress, and notifications (any authenticated user)
  - `POST /api/payments/dev/simulate-paid/{code}` is `ADMIN` only and works only while `PAYMENT_DEV_SIMULATE=true`
- **Trainer Endpoints** (`TRAINER`, `ADMIN`): `/api/trainer/**`
- **Staff Endpoints** (`STAFF`, `ADMIN`):
  - `/api/staff/**`, `/api/checkins/**`, `GET`/`PUT /api/leads/**`
  - Shared admin endpoints: `/api/admin/bookings/**`, `/api/admin/package-enrollments/**`, `/api/admin/dashboard/summary`, `/api/admin/reports/revenue`, `/api/admin/users/**`
- **Admin-Only Endpoints** (`ADMIN`): all other `/api/admin/**` routes, `POST`/`PUT`/`DELETE /api/equipments/**`, and `/actuator/**`
- **Hardening**: CORS limited to `CORS_ALLOWED_ORIGINS`; login, registration and OTP endpoints are rate-limited per IP; uploads are validated by file signature; the `prod` profile enforces strong secrets (see [Production Deployment](#6-production-deployment)).

---

## 10. Scientific Basis & Nutrition Calculation Methodology

FitLife's body-metric tracking and daily nutrition estimation features are implemented across [`ProgressService.java`](backend/src/main/java/com/fitness/service/workout/ProgressService.java), [`progressService.js`](frontend/src/services/progressService.js), [`ClientProfilePage.jsx`](frontend/src/pages/client/ClientProfilePage.jsx), [`ClientDashboard.jsx`](frontend/src/pages/client/ClientDashboard.jsx), [`ProgressTrackingPage.jsx`](frontend/src/pages/client/ProgressTrackingPage.jsx), [`AdminUsersPage.jsx`](frontend/src/pages/admin/AdminUsersPage.jsx), and [`nutritionCalc.js`](frontend/src/utils/nutritionCalc.js). All formulas and thresholds are grounded in established clinical, public-health, and sports-nutrition standards.

### 10.1. Body Mass Index (BMI) & Classification

- **Formula**:
  $$\text{BMI} = \frac{\text{weight (kg)}}{[\text{height (m)}]^2}$$
  Computed to 1 decimal place (`RoundingMode.HALF_UP` in `ProgressService.java`; `Math.round((w / (h * h)) * 10) / 10` in `progressService.js`).
- **Ideal Weight Reference Range** (`ClientProfilePage.jsx`):
  $$\text{Ideal Weight (kg)} \in \left[18.5 \times \text{height (m)}^2,\; 24.9 \times \text{height (m)}^2\right]$$
- **Classification Thresholds**:

  | Category | WHO Global Adult Standard (`ClientProfilePage`, `ClientDashboard`, `AdminUsersPage`) | WHO Asia-Pacific Standard — IDI & WPRO 2000 (`ProgressTrackingPage`) |
  | :--- | :--- | :--- |
  | **Underweight** | `< 18.5` | `< 18.5` |
  | **Normal** | `18.5 – 24.9` | `18.5 – 22.9` |
  | **Overweight** | `25.0 – 29.9` | `23.0 – 24.9` |
  | **Obese** | `>= 30.0` | `>= 25.0` |

> **Note**: Both WHO standards are documented in the codebase—global adult cut-offs for general profile/dashboard screening, and WHO Asia-Pacific (IDI & WPRO) cut-offs on the InBody progress-tracking screen to better reflect cardiometabolic risk in Asian populations.

### 10.2. Basal Metabolic Rate (BMR) — Mifflin–St Jeor Equation (1990)

Implemented in `calculateBMR()` ([`nutritionCalc.js`](frontend/src/utils/nutritionCalc.js)):

- **Male**: $\text{BMR} = 10 \times \text{weight (kg)} + 6.25 \times \text{height (cm)} - 5 \times \text{age (years)} + 5$
- **Female**: $\text{BMR} = 10 \times \text{weight (kg)} + 6.25 \times \text{height (cm)} - 5 \times \text{age (years)} - 161$

- **Rationale**: Mifflin–St Jeor (1990) was selected over the older Harris–Benedict (1919) equation because systematic validation (Frankenfield et al., 2005) demonstrated it to be the most reliable predictive resting metabolic rate (RMR) equation across both non-obese and obese adults (estimating within $\pm 10\%$ of measured RMR in ~82% of non-obese individuals).
- **Input Validation Bounds** (`INPUT_LIMITS`): Age `14–80` years, Height `120–230` cm, Weight `30–250` kg.

### 10.3. Total Daily Energy Expenditure (TDEE)

Implemented in `calculateTDEE()` as $\text{TDEE} = \text{round}(\text{BMR} \times \text{Activity Factor})$ using standard physical activity multipliers (`ACTIVITY_LEVELS`):

| Activity Level (`id`) | Multiplier | Description |
| :--- | :---: | :--- |
| `SEDENTARY` | `1.2` | Desk job, little or no exercise |
| `LIGHT` | `1.375` | Light exercise 1–3 times/week |
| `MODERATE` | `1.55` | Moderate exercise 3–5 times/week |
| `ACTIVE` | `1.725` | Hard exercise 6–7 times/week |
| `VERY_ACTIVE` | `1.9` | Training twice a day or heavy manual work |

### 10.4. Goal-Based Target Calories & Safety Guardrails

Implemented in `calculateTargetCalories()` (rounded to the nearest `10 kcal`):

| Goal (`id`) | Adjustment vs. TDEE | Rationale |
| :--- | :---: | :--- |
| `FAT_LOSS` | `-20%` (`TDEE × 0.80`) | Moderate energy deficit to promote sustainable fat loss while helping preserve lean mass |
| `MAINTAIN` | `0%` (`TDEE × 1.00`) | Energy balance for weight maintenance |
| `MUSCLE_GAIN` | `+10%` (`TDEE × 1.10`) | Conservative caloric surplus to support hypertrophy while limiting excess fat gain |

- **Built-in Safety Warnings** (`calculateNutrition()`):
  - Flags a warning whenever `targetCalories < BMR` (advising a smaller deficit or professional consultation).
  - Flags a warning if minimum protein and fat floors already exceed `targetCalories + 50 kcal`.

### 10.5. Macronutrient Allocation & Energy Conversion

Implemented in `calculateMacros()` ([`nutritionCalc.js`](frontend/src/utils/nutritionCalc.js)):

- **Atwater General Energy Factors** (`KCAL_PER_GRAM`): Protein = `4 kcal/g`, Carbohydrates = `4 kcal/g`, Fat = `9 kcal/g`.
- **Protein (Weight-Based, ISSN & ACSM Sports Nutrition Range)**:
  - `MAINTAIN`: `1.8 g/kg`
  - `MUSCLE_GAIN`: `2.0 g/kg`
  - `FAT_LOSS`: `2.2 g/kg` (higher protein intake helps preserve fat-free mass during an energy deficit)
- **Fat**: $\max\left(\frac{0.25 \times \text{targetCalories}}{9},\; 0.8 \times \text{weightKg}\right)$ — aligns with the IOM Acceptable Macronutrient Distribution Range (AMDR: `20–35%` of total energy) while enforcing a `0.8 g/kg` floor to support endocrine function and fat-soluble vitamin absorption.
- **Carbohydrates**: Allocated from remaining calories ($\max(0,\; \text{remainingKcal} / 4)$) as the primary adjustable energy substrate for training performance.

### 10.6. Daily Hydration Estimate

Implemented in `calculateWater()` ([`nutritionCalc.js`](frontend/src/utils/nutritionCalc.js)):

- **Formula**: `35 ml/kg` of body weight, rounded to the nearest `50 ml` — consistent with standard adult dietetic hydration guidelines (`~30–35 ml/kg/day`, EFSA / IOM reference ranges).

### 10.7. Clinical Scope & Disclaimer

As displayed in [`NutritionCalculator.jsx`](frontend/src/components/common/NutritionCalculator.jsx), all BMR, TDEE, macronutrient, BMI, and hydration outputs are **general fitness and educational reference estimates**—they do not constitute medical diagnosis or individualized clinical nutrition therapy. Users should track real-world body weight and body-composition trends over 2–3 weeks and adjust targets or consult a licensed physician or registered dietitian when needed.

### 10.8. References

1. **World Health Organization (WHO)** (2000). *Obesity: Preventing and Managing the Global Epidemic*. WHO Technical Report Series 894. (BMI formula and global adult classification cut-offs).
2. **WHO / IASO / IOTF** (2000). *The Asia-Pacific Perspective: Redefining Obesity and Its Treatment*. Health Communications Australia. (Asia-Pacific BMI classification: `18.5 / 23.0 / 25.0 kg/m²`).
3. **Mifflin, M. D., St Jeor, S. T., Hill, L. A., Scott, B. J., Daugherty, S. A., & Koh, Y. O.** (1990). A new predictive equation for resting energy expenditure in healthy individuals. *American Journal of Clinical Nutrition*, 51(2), 241–247.
4. **Frankenfield, D., Roth-Yousey, L., & Compher, C.** (2005). Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review. *Journal of the American Dietetic Association*, 105(5), 775–789.
5. **Food and Agriculture Organization (FAO)** (2003). *Food Energy — Methods of Analysis and Conversion Factors*. FAO Food and Nutrition Paper 77. (Atwater general energy conversion factors: 4 / 4 / 9 kcal/g).
6. **Jäger, R., Kerksick, C. M., Campbell, B. I., et al.** (2017). International Society of Sports Nutrition Position Stand: protein and exercise. *Journal of the International Society of Sports Nutrition (JISSN)*, 14:20.
7. **Thomas, D. T., Erdman, K. A., & Burke, L. M.** (2016). Position of the Academy of Nutrition and Dietetics, Dietitians of Canada, and the American College of Sports Medicine: Nutrition and Athletic Performance. *Medicine & Science in Sports & Exercise*, 48(3), 543–568.
8. **Institute of Medicine (IOM) / National Academies** (2005). *Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids*. National Academies Press. (AMDR 20–35% dietary fat).
9. **EFSA Panel on Dietetic Products, Nutrition, and Allergies** (2010). Scientific Opinion on Dietary Reference Values for water. *EFSA Journal*, 8(3):1459; and **IOM** (2004). *Dietary Reference Intakes for Water, Potassium, Sodium, Chloride, and Sulfate*.
