# FitLife — Fitness & Nutrition Management System

FitLife is a full-stack gym, personal training, nutrition coaching, and supplement e-commerce platform combining a **Spring Boot 3.3 REST API** (`backend/`), **PostgreSQL** (`database/`), and a **React 18 + Vite 6 + Tailwind CSS 3** single-page application (`frontend/`).

---

## 1. Key Features

- **Role-Based Portals**: Four distinct roles (`ADMIN`, `STAFF`, `TRAINER`, `CLIENT`) protected by stateless JWT authentication and route guards.
- **Authentication & Identity**:
  - Sign in using email, username, or phone number via stateless JWT (`jjwt`).
  - Phone-based self-registration (`POST /api/auth/register-phone`) with IP rate limiting.
  - Google OAuth 2.0 sign-in (`POST /api/auth/google`).
  - Front-desk phone verification (`phoneVerified`), required before placing Cash-on-Delivery (COD) orders or checking in at the gym.
- **Payments & Vouchers**:
  - VietQR bank transfer integration via SePay webhook (`POST /api/payments/webhook/sepay`).
  - Scheduled QR expiration (`PaymentExpirationScheduler`) and optional local dev payment simulation (`app.payment.dev-simulate-enabled`).
  - Discount voucher validation and Admin bank transaction reconciliation.
- **Coaching & Nutrition**:
  - Personalized weekly workout plan and nutrition plan builders for trainers.
  - Healthy meal library, daily calorie/workout diary, body measurement & BMI progress tracking, and two-way client–trainer consultations.
- **Front Desk & Operations**:
  - QR-code member check-in scanner, desk POS for walk-in daily passes, memberships, and products, PT booking management, quick member lookup, and contact lead management.
- **E-Commerce & Media**:
  - Supplement and gym gear catalog with shopping cart, checkout, order lifecycle tracking (`PENDING` -> `CONFIRMED` -> `SHIPPING` -> `COMPLETED`), and local file uploads served from `/uploads/**`.

---

## 2. Tech Stack & Project Structure

### Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot 3.3.5, Spring Security 6 (Stateless JWT via `jjwt` 0.12.6), Spring Data JPA / Hibernate, PostgreSQL, Google API Client (`2.9.2`), Lombok, Spring Boot Actuator, Maven |
| **Frontend** | React 18 (`18.3.1`), Vite 6 (`6.0.1`), Tailwind CSS 3 (`3.4.15`), React Router DOM v6 (`6.28.0`), Axios (`1.7.0` with 10s in-memory GET cache & in-flight request deduplication), Lucide React, `@react-oauth/google`, `qrcode.react`, `jsqr` |
| **UI Design** | Responsive layout across desktop, tablet, and mobile; dark `ink` (`#111418`) surfaces, energetic orange `brand` (`#F97316`) accents, `zinc` neutrals, `Barlow` and `Barlow Condensed` typography |

### Directory Structure

```text
Fitness_nutrition_system/
├── backend/                     # Spring Boot REST API (Maven, Java 21)
│   ├── src/main/java/com/fitness/
│   │   ├── config/              # SecurityConfig, JWT filter/provider, rate limiter, payment props
│   │   ├── controller/          # REST controllers
│   │   ├── dto/                 # Request/response DTOs
│   │   ├── Exception/           # GlobalExceptionHandler & custom coded exceptions
│   │   ├── model/               # JPA @Entity classes (28 database tables)
│   │   ├── repository/          # Spring Data JPA repositories
│   │   └── service/             # Business logic & SePay/Google Auth services
│   └── src/main/resources/
│       └── application.properties
├── database/
│   └── gym_db.sql               # Idempotent PostgreSQL schema sync & sample seed data
├── frontend/                    # React + Vite SPA
│   ├── src/
│   │   ├── components/          # Shared UI, charts, layouts, route guards, auth components
│   │   ├── context/             # AuthContext, CartContext, ToastContext, ConfirmContext
│   │   ├── pages/               # Public, Auth, Client, Trainer, Staff, Admin, Common pages
│   │   ├── routes/AppRoutes.jsx # Central route definitions (58 routes)
│   │   └── services/            # Axios client & domain API modules
│   ├── .env
│   └── package.json
└── README.md
```

---

## 3. Getting Started

### Prerequisites

- **JDK 21** (`JAVA_HOME` must point to JDK 21; Lombok compilation fails on newer JDK versions such as JDK 26)
- **Apache Maven** (`mvn` installed globally — the repository does not include a Maven wrapper)
- **Node.js 18+** and **npm**
- **PostgreSQL** running on port `5432`

### Step 1 — Create the Database

Create an empty PostgreSQL database named `gym_db`:

```sql
CREATE DATABASE gym_db;
```

### Step 2 — Configure & Start the Backend (First Run)

1. Review `backend/src/main/resources/application.properties` and adjust values for your local environment (or override via environment variables):

   ```properties
   server.port=8080
   spring.datasource.url=jdbc:postgresql://localhost:5432/gym_db
   spring.datasource.username=<your-postgres-username>
   spring.datasource.password=<your-postgres-password>

   app.jwt.secret=<your-32+-byte-jwt-secret>
   app.jwt.expiration-ms=86400000

   # VietQR / SePay configuration (supports environment variable overrides)
   app.payment.sepay.bank-code=${SEPAY_BANK_CODE:MBBank}
   app.payment.sepay.bank-name=${SEPAY_BANK_NAME:MB Bank}
   app.payment.sepay.account-number=${SEPAY_ACCOUNT_NUMBER:<your-bank-account-number>}
   app.payment.sepay.account-name=${SEPAY_ACCOUNT_NAME:<your-account-holder-name>}
   app.payment.sepay.webhook-api-key=${SEPAY_WEBHOOK_API_KEY:<your-sepay-webhook-key>}
   app.payment.qr-expire-minutes=${PAYMENT_QR_EXPIRE_MINUTES:10}
   app.payment.dev-simulate-enabled=${PAYMENT_DEV_SIMULATE:true}

   # Google OAuth 2.0 Web Client ID
   app.google.client-id=<your-google-oauth-client-id>
   ```

2. Run the backend once from `Fitness_nutrition_system/backend` (running from `backend/` is required so relative `uploads/` file paths resolve properly):

   ```bash
   cd Fitness_nutrition_system/backend
   mvn spring-boot:run
   ```

   Hibernate (`spring.jpa.hibernate.ddl-auto=update`) automatically creates all 28 tables, foreign keys, constraints, and indexes from the `@Entity` models.

### Step 3 — Seed Sample Data

1. Stop the backend server.
2. Run the idempotent UTF-8 seed script (which applies PostgreSQL constraints/indexes that `ddl-auto=update` cannot alter, truncates all 28 tables, and inserts clean sample records):

   ```bash
   psql -U postgres -d gym_db -f database/gym_db.sql
   ```

3. Restart the backend (`mvn spring-boot:run`). The API will be available at `http://localhost:8080`.
   - To build a production JAR: `mvn clean package`

### Step 4 — Configure & Run the Frontend

1. Update `frontend/.env` with your Google OAuth 2.0 Web Client ID (with `http://localhost:5173` configured as an Authorized JavaScript origin in Google Cloud Console):

   ```env
   VITE_GOOGLE_CLIENT_ID=<your-google-oauth-web-client-id>
   ```

2. Install dependencies and start the Vite development server:

   ```bash
   cd Fitness_nutrition_system/frontend
   npm install
   npm run dev
   ```

   Access the web app at `http://localhost:5173`.
   - To create a production build: `npm run build`

---

## 4. Demo Accounts

You can sign in using **email**, **username**, or **phone number** (or via **Google OAuth**). All seeded accounts share the password `123456`:

| Role | Email | Username | Phone | Password | Permissions & Scope |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin** (`ROLE_ADMIN`) | `admin@gym.com` | `admin` | `0988111222` | `123456` | Full system administration: users, trainers, packages, enrollments, equipment, products, orders, bank reconciliation, leads, reports, settings |
| **Staff / Receptionist** (`ROLE_STAFF`) | `staff@gym.com` | `staff` | `0933221100` | `123456` | Member QR check-in, phone verification, walk-in POS sales, booking management, member lookup, contact leads |
| **Personal Trainer** (`ROLE_TRAINER`) | `pt_hoang@gym.com` | `pt_hoang` | `0912345678` | `123456` | Teaching schedule, assigned clients, workout & nutrition builders, client consultations, session attendance |
| **VIP Member** (`ROLE_CLIENT`) | `caotuan@gmail.com` | `caotuan` | `0977889900` | `123456` | Active 12-month VIP membership with PT sessions, bookings, workout/nutrition plans, supplement orders, diary & progress tracking |
| **Standard Member** (`ROLE_CLIENT`) | `minhduc@gmail.com` | `minhduc` | `0966554433` | `123456` | Active 1-month membership, profile management, and fitness tracking |

> Additional seeded trainer accounts (password `123456`): `pt_mai@gym.com` (`pt_mai`), `pt_cuong@gym.com` (`pt_cuong`), and `pt_dang@gym.com` (`pt_dang`).

---

## 5. Frontend Routes & Screen Matrix (58 Routes)

All routes are defined in [`frontend/src/routes/AppRoutes.jsx`](frontend/src/routes/AppRoutes.jsx).

### Public & Auth (`MainLayout` — 14 routes)

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 1 | Home | `/` | Landing page showcasing gym facilities, featured packages, trainers, and equipment |
| 2 | About Us | `/about` | Brand story, facilities overview, and training philosophy |
| 3 | Packages List | `/packages` | Membership catalog (Daily Pass, 1-month, 6-month, 12-month VIP) |
| 4 | Package Detail | `/packages/:id` | Benefits, duration, included PT sessions, and enrollment action |
| 5 | Equipment Library | `/equipments` | Gym equipment catalog with muscle-group filters and usage guides |
| 6 | Trainers Directory | `/trainers` | Personal trainer directory with specialty filtering |
| 7 | Trainer Detail | `/trainers/:id` | Coach bio, experience, specialty, ratings, and reviews |
| 8 | Supplement Shop | `/products` | Supplements and fitness gear catalog |
| 9 | Product Detail | `/products/:id` | Product details, stock status, and add-to-cart action |
| 10 | Contact | `/contact` | Consultation lead form, opening hours, and contact information |
| 11 | Cart & Checkout | `/cart` | Shopping cart, delivery details, voucher application, and order checkout |
| 12 | Sign In | `/login` | JWT login (phone, email, or username) and Google OAuth sign-in |
| 13 | Sign Up | `/register` | Phone-based member registration and Google sign-up |
| 14 | Forgot Password | `/forgot-password` | Account password recovery guidance |

### Client / Member Portal (`/client/*` — 16 routes)

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 15 | Client Dashboard | `/client/dashboard` | Overview of active membership, upcoming PT bookings, and BMI metrics |
| 16 | Profile | `/client/profile` | Personal details, height/weight updates, and live BMI calculation |
| 17 | My Packages | `/client/my-packages` | Active and past membership enrollments, dates, and remaining PT sessions |
| 18 | Package Checkout | `/client/checkout` | Select a personal trainer, apply a voucher, and pay via VietQR or cash |
| 19 | Book PT | `/client/book-pt` | Schedule 1-on-1 personal training sessions based on trainer availability |
| 20 | My Bookings | `/client/my-bookings` | Manage upcoming and past PT session bookings |
| 21 | My Orders | `/client/my-orders` | Track supplement orders (`PENDING` -> `CONFIRMED` -> `SHIPPING` -> `COMPLETED`) |
| 22 | Workout Plan | `/client/workout-plan` | Weekly personalized workout routines assigned by a trainer |
| 23 | Nutrition Plan | `/client/nutrition-plan` | Assigned meal plans and daily macro targets |
| 24 | Meal Library | `/client/meals` | Healthy meal reference library with calorie and macronutrient breakdowns |
| 25 | Consultation | `/client/consultation` | Two-way nutrition and training messaging with the assigned trainer |
| 26 | Diary Log | `/client/diary` | Daily food intake and completed exercise logging |
| 27 | Progress Tracking | `/client/progress` | Weight, body composition, and BMI trend charts over time |
| 28 | Notifications | `/client/notifications` | Alerts for bookings, orders, memberships, and trainer updates |
| 29 | Payment History | `/client/payment-history` | Transaction history for memberships, orders, and VietQR payments |
| 30 | Settings | `/client/settings` | Account password management |

### Trainer / Coach Portal (`/trainer/*` — 8 routes)

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 31 | Trainer Dashboard | `/trainer/dashboard` | Weekly session overview, active client count, and rating summary |
| 32 | My Schedule | `/trainer/schedule` | Teaching calendar and blocked availability slots |
| 33 | My Clients | `/trainer/clients` | Assigned clients with body metrics, goals, and progress summaries |
| 34 | Workout Builder | `/trainer/workout-builder` | Create and customize weekly workout plans for assigned clients |
| 35 | Nutrition Builder | `/trainer/nutrition-builder` | Design meal plans and calorie/macro targets per client |
| 36 | Consultations | `/trainer/consultations` | Review and reply to client nutrition and fitness questions |
| 37 | Session Management | `/trainer/sessions` | Confirm and mark PT sessions as completed or manage attendance |
| 38 | Trainer Profile | `/trainer/profile` | Update bio, specialty, years of experience, and avatar |

### Staff / Receptionist Portal (`/staff/*` — 6 routes)

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 39 | Staff Dashboard | `/staff/dashboard` | Shift summary: today's check-ins, pending bookings, and desk activity |
| 40 | Member Check-in | `/staff/check-in` | QR scanner and phone/email lookup to validate active memberships on entry |
| 41 | Booking Management | `/staff/bookings` | Confirm, reschedule, or cancel PT session bookings |
| 42 | Desk POS | `/staff/pos` | Walk-in daily pass, membership enrollment, and product sales at the counter |
| 43 | Member Lookup | `/staff/lookup` | Fast member lookup, phone verification, and phone number reclaim actions |
| 44 | Leads Management | `/staff/leads` | Track and follow up on inquiries submitted through the Contact page |

### Admin Portal (`/admin/*` — 12 routes)

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 45 | Admin Dashboard | `/admin/dashboard` | Revenue overview, membership growth, orders, and operational KPIs |
| 46 | User Management | `/admin/users` | Filter users by role and activate or disable accounts |
| 47 | Trainer Management | `/admin/trainers` | Create, edit, and manage gym personal trainers |
| 48 | Package Management | `/admin/packages` | Manage membership packages and daily passes |
| 49 | Enrollment Management | `/admin/package-enrollments` | Monitor, approve, or cancel membership enrollments |
| 50 | Equipment Management | `/admin/equipments` | Manage gym equipment entries, images, muscle groups, and guides |
| 51 | Product Management | `/admin/products` | Manage supplement/gear inventory, pricing, and stock levels |
| 52 | Order Management | `/admin/orders` | Process orders through `PENDING` -> `CONFIRMED` -> `SHIPPING` -> `COMPLETED` |
| 53 | Bank Reconciliation | `/admin/reconciliation` | Reconcile VietQR / SePay bank transactions against system payments |
| 54 | Leads Management | `/admin/leads` | Oversee and update customer consultation leads |
| 55 | Reports & Analytics | `/admin/reports` | Monthly revenue breakdowns and business analytics |
| 56 | System Settings | `/admin/settings` | Configure system parameters, voucher codes, and policies |

### Common System Pages (2 routes)

| # | Screen | Route | Description |
| :--- | :--- | :--- | :--- |
| 57 | Access Denied | `/403` | Role guard fallback when a user lacks permission for a route |
| 58 | Not Found | `/404` | Fallback page for unknown URLs |

---

## 6. API & Security Overview

Access control is configured by URL prefix in [`SecurityConfig.java`](backend/src/main/java/com/fitness/config/SecurityConfig.java):

- **Public Endpoints**:
  - Auth: `POST /api/auth/login`, `POST /api/auth/register-phone`, `POST /api/auth/google`
  - Catalog & Marketing (`GET`): `/api/packages/**`, `/api/equipments/**`, `/api/products/**`, `/api/product/**`, `/api/trainers/**`, `/api/vouchers/**`
  - Public Actions (`POST`): `/api/vouchers/validate`, `/api/leads`
  - Payment Webhook: `POST /api/payments/webhook/sepay` (validated via `Authorization: Apikey` header)
  - Static Uploads: `/uploads/**`
- **Authenticated Endpoints** (valid JWT required):
  - `/api/auth/me`, `/api/users/**`, `/api/package-enrollments/**`, `/api/bookings/**`, `/api/payments/**`, `/api/meals/**`
  - Member & Coaching: `/api/nutrition-plans/**` (`CLIENT`, `ADMIN`), `/api/consultations/**` (`CLIENT`, `TRAINER`, `ADMIN`), plus orders, workout plans, diary, progress, and notifications
- **Trainer Endpoints** (`TRAINER`, `ADMIN`):
  - `/api/trainer/**`
- **Staff Endpoints** (`STAFF`, `ADMIN`):
  - `/api/staff/**`, `/api/checkins/**`, `GET`/`PUT /api/leads/**`
  - Shared admin endpoints: `/api/admin/bookings/**`, `/api/admin/package-enrollments/**`, `/api/admin/dashboard/summary`, `/api/admin/reports/revenue`, `/api/admin/users/**`
- **Admin-Only Endpoints** (`ADMIN`):
  - All other `/api/admin/**` routes, `POST`/`PUT`/`DELETE /api/equipments/**`, and `/actuator/**`
