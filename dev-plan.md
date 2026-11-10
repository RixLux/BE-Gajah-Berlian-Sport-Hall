# 📋 Development Plan & Phase Checklist — Gajah Berlian Sport Hall Backend

This document breaks down the end-to-end backend development into distinct, sequential phases following **Clean Architecture** and the architectural blueprints in [`Plan.md`](file:///home/awchan/Project/TechnoEnterpreneurship/Gajah-Berlian-Sport-Hall/BE-Gajah-Berlian-Sport-Hall/Plan.md) and [`Rules.md`](file:///home/awchan/Project/TechnoEnterpreneurship/Gajah-Berlian-Sport-Hall/BE-Gajah-Berlian-Sport-Hall/Rules.md).

---

## 🧭 Progress Dashboard

- [x] **Phase 0: Workspace Setup & Dependency Installation** *(Completed)*
- [x] **Phase 1: Database, PostGIS & Infrastructure Skeleton** *(Completed)*
- [x] **Phase 2: Core Domain Layer (Layer 1 — Entities, Value Objects & Ports)** *(Completed)*
- [x] **Phase 3: Application Layer & Use Cases (Layer 2 — Business Logic & Interfaces)** *(Completed)*
- [x] **Phase 4: Infrastructure Adapters (Layer 3 — Prisma, Redis, Midtrans & Mapbox)** *(Completed)*
- [x] **Phase 5: Presentation Layer (Layer 4 — HTTP Controllers, Guards & Webhooks)** *(Completed)*
- [x] **Phase 6: Concurrency Safety, Expiration Crons & Frontend Integration** *(Completed)*
- [x] **Phase 7: Comprehensive Testing, Security Hardening & Deployment** *(Completed)*

---

## 📦 Phase 0: Workspace Setup & Dependency Installation *(Completed)*

- [x] Initialize backend repository structure, `package.json`, `tsconfig.json`, and `nest-cli.json`.
- [x] Configure TypeScript paths (`@core/*`, `@infrastructure/*`, `@presentation/*`).
- [x] Install runtime dependencies: `@nestjs/*`, `@prisma/client`, `ioredis`, `redlock`, `midtrans-client`, `bcryptjs`, `class-validator`.
- [x] Install dev dependencies: `@nestjs/cli`, `prisma`, `typescript`, `jest`, `supertest`.
- [x] Create initial Clean Architecture folder hierarchy in `src/`.
- [x] Create `docker-compose.yml` for PostgreSQL (with PostGIS) and Redis.
- [x] Create `.env.example` with standard environment configurations.
- [x] Verify basic NestJS bootstrap and compilation (`npm run build`).

---

## 🗄️ Phase 1: Database, PostGIS & Infrastructure Skeleton *(Completed)*

**Goal:** Establish local containerized datastores, run initial Prisma migrations, enable PostGIS and GiST exclusion constraints, and seed initial venue data.

### Tasks
- [x] **1.1 Local Datastores Startup & Config**
  - [x] Configure PostgreSQL with PostGIS (`postgis/postgis:16-3.4-alpine`) and Redis (`redis:7-alpine`) via `docker-compose.yml`.
  - [x] Setup `.env.example` with database connection and credentials.
- [x] **1.2 Database Migrations & Constraints**
  - [x] Generate initial schema DDL and migrations directory structure.
  - [x] Implement custom SQL migration (`20261104000000_init_schema/migration.sql`) including:
    - [x] PostGIS spatial geometry column (`location geometry(Point, 4326)`) and GiST spatial index on `venues`.
    - [x] `btree_gist` extension and `no_overlapping_bookings` GiST range exclusion constraint (`tstzrange`) on `bookings`.
  - [x] Generate and sync Prisma Client with PostgreSQL extension preview features enabled.
- [x] **1.3 Database Seed Script & Service**
  - [x] Create `prisma/seed.ts`:
    - [x] Seed default admin user (`admin@gajahberlian.com` with `ADMIN` role).
    - [x] Seed demo customer user (`customer@demo.com` with `CUSTOMER` role).
    - [x] Seed primary venue (*Gajah Berlian Sport Hall*) with operating hours (08:00–22:00) and coordinates.
    - [x] Seed 2 badminton courts (*Lapangan 1* & *Lapangan 2*) with standard rate (Rp40.000/hr).
  - [x] Configure `seed` command in `package.json`.
  - [x] Implement `PrismaService` and `PrismaModule` with connection lifecycle hooks.

---

## 💎 Phase 2: Core Domain Layer (Layer 1 — Enterprise Business Rules) *(Completed)*

**Goal:** Implement pure TypeScript entities, value objects, exceptions, and repository port interfaces without any external framework dependencies.

### Tasks
- [x] **2.1 Domain Common Building Blocks (`src/core/domain/common`)**
  - [x] Implement `Entity<T>` abstract base class with ID equality.
  - [x] Implement `ValueObject<T>` abstract base class for structural equality.
  - [x] Implement `DomainException` base class.
- [x] **2.2 User Domain (`src/core/domain/user`)**
  - [x] Create `User` entity with role checking (`isAdmin()`, `isCustomer()`).
  - [x] Create `Email` value object with regex validation.
  - [x] Create `IUserRepository` port interface (`findById`, `findByEmail`, `save`).
- [x] **2.3 Venue & Court Domain (`src/core/domain/court`)**
  - [x] Create `Venue` entity with `isWithinOperatingHours(startHour, endHour)` validation.
  - [x] Create `Court` entity with hourly rate validation.
  - [x] Create `TimeSlot` value object representing `(date, startHour, duration, endHour)`.
  - [x] Create `ICourtRepository` port interface.
  - [x] Create `IVenueRepository` port interface.
- [x] **2.4 Booking Domain (`src/core/domain/booking`)**
  - [x] Create `Booking` aggregate root with domain methods:
    - [x] `Booking.create(...)` factory validating duration (1–4 hours) and operating window ($\le 22:00$).
    - [x] `booking.confirmPayment()` (transitions from `PENDING_PAYMENT` to `CONFIRMED`).
    - [x] `booking.markExpired()` (transitions to `EXPIRED`).
    - [x] `booking.cancel(reason)` (transitions to `CANCELLED`).
  - [x] Create `BookingCode` value object generating human-readable codes (`GB-YYYYMMDD-XXXX`).
  - [x] Create `BookingStatus` enum.
  - [x] Create domain exceptions: `InvalidBookingDurationException`, `BookingExpiredException`, `CourtSlotUnavailableException`.
  - [x] Create `IBookingRepository` port interface.
- [x] **2.5 Payment Domain (`src/core/domain/payment`)**
  - [x] Create `Payment` entity with state transitions (`pending`, `settlement`, `expire`, `deny`, `cancel`).
  - [x] Create `PaymentMethod` value object.
  - [x] Create `IPaymentRepository` port interface.
- [x] **2.6 Domain Unit Tests**
  - [x] Unit tests for `Booking` invariant enforcement (prevent duration $> 4$, end time $> 22$, past dates).
  - [x] Unit tests for `TimeSlot` overlap detection.
  - [x] Unit tests for `User` and `Email` value objects.
  - [x] Verified 100% pass across all 37 test cases in 4 test suites.

---

## ⚙️ Phase 3: Application Layer & Use Cases (Layer 2 — Application Business Rules) *(Completed)*

**Goal:** Implement use cases, application query/command objects, DTOs, and declare outbound port interfaces for infrastructure services.

### Tasks
- [x] **3.1 Outbound Port Interfaces (`src/core/application/ports`)**
  - [x] Create `ILockManager` interface: `acquireLock(key, ttlMs)` and `releaseLock(key, token)`.
  - [x] Create `ISlotHoldManager` interface: `holdSlots`, `releaseHold`, `isAnySlotHeld`, `getHeldHoursForCourtAndDate`.
  - [x] Create `IPaymentGateway` interface: `createSnapTransaction(params)` and `verifyWebhookSignature(payload)`.
  - [x] Create `ITokenService` interface: `generateTokens(user)` and `verifyAccessToken(token)`.
  - [x] Create `IPasswordHasher` interface: `hash(password)` and `compare(plain, hashed)`.
  - [x] Create `IWebhookLogRepository` interface: `exists(eventId)` and `record(...)`.
  - [x] Create `IMaintenanceRepository` interface: `findByCourtAndDate`, `save`, `delete`.
- [x] **3.2 Authentication Use Cases (`src/core/application/auth`)**
  - [x] `RegisterCustomerUseCase`: Validate unique email, hash password, create user entity, persist, issue tokens.
  - [x] `LoginUseCase`: Authenticate credentials, issue access & refresh tokens.
  - [x] `RefreshTokenUseCase`: Verify refresh token and issue new token pair.
  - [x] `GetCurrentUserQuery`: Return sanitized user profile and roles.
- [x] **3.3 Court & Availability Use Cases (`src/core/application/availability`)**
  - [x] `GetCourtsQuery`: List active courts for venue.
  - [x] `CheckAvailabilityQuery`:
    - [x] Fetch operational hours (08:00–22:00).
    - [x] Fetch existing active bookings (`PENDING_PAYMENT`, `CONFIRMED`) and maintenance blocks for the date.
    - [x] Check active Redis holds for pending checkouts.
    - [x] Return slot matrix: array of hourly slots with availability flags and blocked reasons.
- [x] **3.4 Booking Engine Use Cases (`src/core/application/booking`)**
  - [x] `CreateBookingReservationUseCase`:
    - [x] Acquire Redis distributed lock for requested slot (`lock:court:{courtId}:{date}:{hour}`).
    - [x] Verify court existence and operating hours.
    - [x] Verify slot availability in database (no overlapping active bookings).
    - [x] Calculate server-side total: `(hourlyRate * duration) + serviceFee (Rp2.000)`.
    - [x] Persist booking with status `PENDING_PAYMENT` and `expiresAt = now + 15 minutes`.
    - [x] Set 15-minute Redis reservation hold.
    - [x] Release Redis lock in `finally` block.
  - [x] `GetBookingByCodeQuery`: Retrieve booking receipt and payment state.
  - [x] `GetCustomerBookingsQuery`: Retrieve authenticated user's booking history.
  - [x] `CancelBookingUseCase`: Cancel pending booking and release held slot.
- [x] **3.5 Payment & Webhook Use Cases (`src/core/application/payment`)**
  - [x] `CreatePaymentSessionUseCase`:
    - [x] Verify booking is in `PENDING_PAYMENT` and not expired.
    - [x] Request Snap token / QRIS payload from `IPaymentGateway`.
    - [x] Create and save `Payment` entity.
  - [x] `ProcessMidtransWebhookUseCase`:
    - [x] Verify SHA-512 cryptographic signature.
    - [x] Check idempotency via `IWebhookLogRepository`.
    - [x] Transition `Payment` and `Booking` statuses accordingly (`settlement`, `expire`, `cancel`).
- [x] **3.6 Admin Management Use Cases (`src/core/application/admin`)**
  - [x] `GetAdminDashboardStatsQuery`: Compute total bookings, revenue, and court status.
  - [x] `CreateMaintenanceBlockUseCase` & `DeleteMaintenanceBlockUseCase`.
  - [x] `ExpireStaleBookingsUseCase`: Clean up expired pending bookings and release holds.
- [x] **3.7 Application Unit Tests**
  - [x] Test `RegisterCustomerUseCase`, `LoginUseCase`, `RefreshTokenUseCase`, `GetCurrentUserQuery`.
  - [x] Test `CheckAvailabilityQuery` across occupied, held, maintenance, and past slots.
  - [x] Test `CreateBookingReservationUseCase`, `CancelBookingUseCase`, `ExpireStaleBookingsUseCase`.
  - [x] Test `CreatePaymentSessionUseCase` and `ProcessMidtransWebhookUseCase` (signature validation & idempotency).
  - [x] Test `GetCourtsQuery`, `GetBookingByCodeQuery`, `GetCustomerBookingsQuery`, and Admin stats.
  - [x] Verified 100% pass across all 63 unit tests in 10 test suites.

---

## 🔌 Phase 4: Infrastructure Adapters (Layer 3 — Implementation) *(Completed)*

**Goal:** Implement database persistence with Prisma, distributed locking with Redis, Midtrans payment gateway, Mapbox geocoding, and JWT auth.

### Tasks
- [x] **4.1 Prisma Repositories & Database Service (`src/infrastructure/database`)**
  - [x] Implement `PrismaService` managing database lifecycle and connection pooling.
  - [x] Implement `PrismaBookingRepository` (with domain entity mappers).
  - [x] Implement `PrismaCourtRepository` and `PrismaVenueRepository`.
  - [x] Implement `PrismaUserRepository` and `PrismaPaymentRepository`.
  - [x] Implement `PrismaMaintenanceRepository` and `PrismaWebhookLogRepository`.
  - [x] Register and wire all repositories to domain tokens in `DatabaseModule`.
- [x] **4.2 Redis Cache & Distributed Lock (`src/infrastructure/cache`)**
  - [x] Implement `RedisService` wrapping `ioredis` with lifecycle management and fallback strategy.
  - [x] Implement `RedisLockManager` (implementing `ILockManager` with atomic SETNX and Lua script unlock).
  - [x] Implement `RedisSlotHoldManager` (implementing `ISlotHoldManager` managing 15-minute temporary slot keys).
  - [x] Register and export cache services in `CacheModule`.
- [x] **4.3 Payment Gateway Integration (`src/infrastructure/payment`)**
  - [x] Implement `MidtransPaymentGateway` (implementing `IPaymentGateway`):
    - [x] Configure Midtrans Snap client with Sandbox/Production keys and development fallback.
    - [x] Implement `createSnapTransaction(...)` passing court items and customer details.
    - [x] Implement `verifyWebhookSignature(...)` using SHA-512 cryptographic hashing.
  - [x] Register and export in `PaymentInfrastructureModule`.
- [x] **4.4 Security & Token Adapters (`src/infrastructure/auth`)**
  - [x] Implement `JwtTokenService` (implementing `ITokenService` with access and refresh tokens).
  - [x] Implement `BcryptPasswordHasher` (implementing `IPasswordHasher` using `bcryptjs`).
  - [x] Register and export in `AuthInfrastructureModule`.
- [x] **4.5 Infrastructure Verification & Tests**
  - [x] Tests for `BcryptPasswordHasher` and `JwtTokenService` (`auth-infrastructure.spec.ts`).
  - [x] Tests for `MidtransPaymentGateway` signature verification (`payment-infrastructure.spec.ts`).
  - [x] Tests for `RedisLockManager` and `RedisSlotHoldManager` (`cache-infrastructure.spec.ts`).
  - [x] Verified 100% pass across all 70 unit tests in 13 test suites.

---

## 🌐 Phase 5: Presentation Layer (Layer 4 — HTTP Controllers, Guards & Webhooks) *(Completed)*

**Goal:** Expose RESTful endpoints conforming strictly to the frontend contract, enforce DTO validations, configure security guards, and format responses.

### Tasks
- [x] **5.1 Common HTTP Infrastructure (`src/presentation/http/common`)**
  - [x] Implement `AllExceptionsFilter` translating domain and HTTP exceptions into RFC 7807 problem details.
  - [x] Implement `ResponseInterceptor` wrapping responses in standard `{ success: true, data, timestamp }` envelope.
  - [x] Implement `@CurrentUser()` custom parameter decorator.
  - [x] Implement `@Roles(...)` metadata decorator.
- [x] **5.2 Security Guards (`src/presentation/http/guards`)**
  - [x] Implement `JwtAuthGuard` protecting authenticated routes.
  - [x] Implement `OptionalJwtAuthGuard` allowing both guest and authenticated requests.
  - [x] Implement `RolesGuard` enforcing `ADMIN` or `STAFF` permissions.
- [x] **5.3 Controllers & DTOs with Validation (`src/presentation/http/controllers`)**
  - [x] **Auth Controller (`/api/v1/auth`)**:
    - [x] `POST /register`: `RegisterRequestDto` $\rightarrow$ User profile and tokens.
    - [x] `POST /login`: `LoginRequestDto` $\rightarrow$ JWT tokens.
    - [x] `POST /refresh`: `RefreshTokenRequestDto` $\rightarrow$ New token pair.
    - [x] `GET /me`: Authenticated profile (`JwtAuthGuard`).
  - [x] **Venues & Courts Controller (`/api/v1/venues`, `/api/v1/courts`)**:
    - [x] `GET /venues`: List active venues.
    - [x] `GET /venues/:slug`: Detailed venue profile.
    - [x] `GET /courts`: List courts (optional `venueId` filter).
  - [x] **Availability Controller (`/api/v1/availability`)**:
    - [x] `GET /availability`: Validates `courtId`, `date`, `duration`. Returns slot availability matrix.
  - [x] **Booking Controller (`/api/v1/bookings`, `/api/v1/me/bookings`)**:
    - [x] `POST /bookings`: `CreateBookingRequestDto` $\rightarrow$ Pending reservation with booking code and breakdown.
    - [x] `GET /bookings/:bookingCode`: Retrieve booking details and receipt.
    - [x] `GET /me/bookings`: Authenticated customer booking history (`JwtAuthGuard`).
    - [x] `POST /bookings/:bookingCode/cancel`: Cancel booking (`JwtAuthGuard`).
  - [x] **Payment Controller (`/api/v1/payments`)**:
    - [x] `POST /bookings/:bookingCode/payment`: Generate Midtrans Snap token and redirect URL.
    - [x] `GET /payments/:paymentCode/status`: Check current payment status.
  - [x] **Midtrans Webhook Controller (`/api/v1/payments/webhook`)**:
    - [x] `POST /payments/webhook`: Handle asynchronous Midtrans server-to-server callback.
  - [x] **Admin Controller (`/api/v1/admin`)**:
    - [x] `GET /admin/dashboard/metrics`: High-level business metrics (`Roles(Role.ADMIN)`).
    - [x] `POST /admin/schedules/maintenance`: Create maintenance blackout slot.
    - [x] `DELETE /admin/schedules/maintenance/:id`: Remove maintenance slot.
- [x] **5.4 Swagger / OpenAPI Documentation & Bootstrap (`src/main.ts`)**
  - [x] Configure `@nestjs/swagger` DocumentBuilder with JWT Bearer authentication, tagged sections, and interactive documentation at `/api/docs`.
  - [x] Global validation pipe with whitelist and transformation enabled.
  - [x] Verified 100% pass across all 78 tests in 15 test suites.

---

## ⚡ Phase 6: Concurrency Safety, Expiration Crons & Frontend Integration *(Completed)*

**Goal:** Implement automated background cleanup for stale reservations, test high-concurrency race conditions, and verify seamless interoperability with the frontend React application.

### Tasks
- [x] **6.1 Background Scheduler for Stale Bookings**
  - [x] Configure `@nestjs/schedule` module in `SchedulerInfrastructureModule`.
  - [x] Implement `BookingExpirationScheduler`:
    - [x] Run every 60 seconds (`@Cron(CronExpression.EVERY_MINUTE)`).
    - [x] Find bookings with status `PENDING_PAYMENT` and `expiresAt < NOW()`.
    - [x] Update status to `EXPIRED`.
    - [x] Evict associated Redis hold keys via `ISlotHoldManager.releaseHold`.
  - [x] Unit test verifying cron execution and slot eviction (`booking-expiration.scheduler.spec.ts`).
- [x] **6.2 Double-Booking Race Condition Stress Test**
  - [x] Implement high-concurrency stress test (`src/infrastructure/concurrency.spec.ts`) launching 10 concurrent booking requests for the exact same court and time slot.
  - [x] Verify that exactly **1** booking succeeds (`201 Created` / status `PENDING_PAYMENT`) and the remaining 9 are rejected with `CourtSlotUnavailableException` (`409 Conflict`).
  - [x] Verify state consistency in datastore with zero race conditions.
- [x] **6.3 Frontend Contract & CORS Integration**
  - [x] Configure frontend `.env.local` pointing `VITE_API_BASE_URL` to `http://localhost:3000/api/v1`.
  - [x] Implement full-featured `apiClient.js` in `FE-Gajah-Berlian-Sport-Hall/src/services/apiClient.js` bridging the frontend UI with live backend endpoints:
    - [x] Venue & Court discovery (`getVenues`, `getCourts`).
    - [x] Real-time slot availability query (`getAvailability`).
    - [x] Atomic booking creation (`createBooking`).
    - [x] Receipt retrieval (`getBooking`).
    - [x] Customer history (`getMyBookings`).
    - [x] Payment generation (`createPaymentSession`) and status check (`getPaymentStatus`).
    - [x] Customer auth (`login`, `register`, `getMe`).
  - [x] Verified build of both Backend (`nest build`) and Frontend (`vite build`).

---

## 🛡️ Phase 7: Comprehensive Testing, Security Hardening & Deployment *(Completed)*

**Goal:** Complete test suites across all layers, harden application security, prepare Docker production container, and establish deployment pipelines.

### Tasks
- [x] **7.1 Comprehensive Testing Suite**
  - [x] Run full unit test suite (18 test suites, 83 passing unit tests).
  - [x] Run hermetic E2E test suite (`npm run test:e2e`, 12 passing end-to-end tests verifying the full booking, auth, availability, and webhook lifecycle).
  - [x] Verified full build compilation (`nest build`).
- [x] **7.2 Security Hardening**
  - [x] Install and configure `helmet` for secure HTTP security headers.
  - [x] Configure `@nestjs/throttler` rate limiting:
    - [x] Global: 100 requests / minute via `ThrottlerGuard`.
    - [x] Sensitive endpoints (Auth `POST /register`, `POST /login`): rate limited to 10 requests / minute.
- [x] **7.3 Healthcheck & Observability**
  - [x] Add `/api/v1/health` endpoint reporting database (`SELECT 1`) and Redis ping status.
  - [x] Unit test verifying healthy, degraded, and down states (`health.controller.spec.ts`).
- [x] **7.4 Production Containerization & Deployment**
  - [x] Create optimized multi-stage `Dockerfile` (build stage, runtime stage with non-root `node` user and healthcheck).
  - [x] Create `.dockerignore` excluding tests, logs, and development dependencies.
