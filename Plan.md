# 🏸 Backend Implementation Plan — Gajah Berlian Sport Hall

## 1. Executive Summary & Vision

The **Gajah Berlian Sport Hall Backend** is an enterprise-grade booking and management system engineered for high availability, zero double-booking tolerance, and frictionless integration with the frontend client. Built on **NestJS**, **PostgreSQL with PostGIS**, **Prisma ORM**, **Redis**, and **Midtrans**, this system serves as the single source of truth for court scheduling, pricing, geo-location queries, booking lifecycle, and automated payment reconciliation.

### Core Objectives
1. **Zero Double-Booking Guarantee:** Eliminate race conditions through a 3-layer concurrency defense (Redis Distributed Locks, Redis Temporary Holds, and PostgreSQL Exclusion Constraints with Range Types).
2. **Server-Authoritative Pricing & Integrity:** All pricing rules (hourly tariffs, dynamic peak/off-peak pricing, service fees, discounts) are strictly calculated server-side. Frontend inputs are treated as untrusted hints.
3. **Automated Payment & Webhook Lifecycle:** Seamless integration with Midtrans (Snap, QRIS, Virtual Account) with cryptographic signature validation, replay attack prevention, and idempotent state synchronization.
4. **Clean Architecture & Maintainability:** Strict boundary separation (Domain, Application, Infrastructure, Presentation) ensuring decoupling from frameworks, libraries, and external vendors.
5. **Geospatial Capabilities:** PostGIS integration for venue geo-indexing, nearby venue discovery, and location validation paired with Mapbox Geocoding.

---

## 2. Technology Stack & Architectural Decisions

| Layer / Concern | Technology | Justification & Architectural Role |
| :--- | :--- | :--- |
| **Runtime & Language** | Node.js (v20+ LTS) & TypeScript (v5+) | Strong typing, enterprise tooling, high asynchronous I/O performance. |
| **Framework** | NestJS (v10+) | Modular, dependency-injection first, scalable architecture supporting Clean Architecture / Hexagonal patterns out of the box. |
| **Primary Database** | PostgreSQL 16 + PostGIS Extension | Relational integrity, ACID transactions, GiST indexing for spatial geometry and time-range overlap exclusion constraints (`tsrange`). |
| **Data Access / ORM** | Prisma ORM (v5+) | Type-safe query generation, reliable migrations, supplemented with raw SQL extensions for PostGIS functions and exclusion constraints. |
| **Cache & Concurrency** | Redis 7+ (`ioredis` / `redlock`) | Distributed mutex locks for atomic slot acquisition, 15-minute booking hold with TTL keys, and token blacklisting/caching. |
| **Payment Gateway** | Midtrans (Snap & Core API) | Indonesian market leader for QRIS, GoPay, and Virtual Accounts. Secure server-to-server webhook callback support. |
| **Maps & Geolocation** | PostGIS + Mapbox Geocoding API | Storing venue coordinates as PostGIS `geometry(Point, 4326)` for radius queries, reverse geocoding via Mapbox API. |
| **Authentication** | JWT (Access & Refresh Tokens) + bcrypt | Stateless authentication for Customers and Role-Based Access Control (RBAC) for Venue Admins/Staff. |
| **API Documentation** | Swagger / OpenAPI (`@nestjs/swagger`) | Auto-generated interactive API contracts conforming to OpenAPI 3.0. |
| **Task Scheduling** | `@nestjs/schedule` & BullMQ (optional) | Automated expiration of uncompleted bookings, daily maintenance cron, and payment reconciliation polling. |
| **Validation & Sanitization** | `class-validator` & `class-transformer` | Strict DTO validation, whitelist filtering, and runtime schema enforcement. |

---

## 3. System Architecture & Component Interactions

```
  ┌──────────────────────────────────────────────────────────────┐
  │                      Client Applications                     │
  │     (React/Vite Customer Web App & Admin Portal)             │
  └───────────────▲──────────────────────────────▲───────────────┘
                  │ HTTPS REST (JSON)            │ HTTPS REST
                  │                              │
  ┌───────────────▼──────────────────────────────▼───────────────┐
  │                    Reverse Proxy / Ingress                   │
  │                     (Nginx / Railway Edge)                   │
  └──────────────────────────────┬───────────────────────────────┘
                                 │
  ┌──────────────────────────────▼───────────────────────────────┐
  │                     NestJS Application                       │
  │  ┌────────────────────────────────────────────────────────┐  │
  │  │ Presentation Layer (Controllers, Filters, Guards)      │  │
  │  └───────────────────────────┬────────────────────────────┘  │
  │  ┌───────────────────────────▼────────────────────────────┐  │
  │  │ Application Layer (Use Cases, Commands, Queries, DTOs) │  │
  │  └─────────────┬────────────────────────────┬─────────────┘  │
  │  ┌─────────────▼───────────────┐ ┌──────────▼─────────────┐  │
  │  │ Domain Layer (Entities,     │ │ Ports (Interfaces for  │  │
  │  │ Value Objects, Rules)       │ │ Repositories & Clients)│  │
  │  └─────────────────────────────┘ └──────────┬─────────────┘  │
  │  ┌──────────────────────────────────────────▼─────────────┐  │
  │  │ Infrastructure Layer (Prisma, Redis, Midtrans, Mapbox) │  │
  │  └────────────────────────────────────────────────────────┘  │
  └─────────────┬───────────────────────┬───────────────┬────────┘
                │                       │               │
  ┌─────────────▼────────────┐ ┌────────▼────────┐ ┌────▼────────┐
  │   PostgreSQL + PostGIS   │ │ Redis (Cache &  │ │ Midtrans &  │
  │ (Data Store + GiST Index)│ │ Dist. Lock TTL) │ │ Mapbox APIs │
  └──────────────────────────┘ └─────────────────┘ └─────────────┘
```

---

## 4. Comprehensive Domain Model & Database Schema

### 4.1 Prisma Schema Design (`schema.prisma`)

```prisma
datasource db {
  provider   = "postgresql"
  url        = env("DATABASE_URL")
  extensions = [postgis]
}

generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["postgresqlExtensions"]
}

enum Role {
  CUSTOMER
  ADMIN
  STAFF
}

enum BookingStatus {
  PENDING_PAYMENT // Created, temporary hold (15-min TTL)
  CONFIRMED       // Paid and guaranteed
  CANCELLED       // Cancelled by user/admin before payment
  EXPIRED         // 15-minute payment window elapsed
  COMPLETED       // Match played
  REFUNDED        // Payment reversed
}

enum PaymentProvider {
  MIDTRANS
}

enum PaymentMethod {
  QRIS
  GOPAY
  BCA_VA
  MANDIRI_VA
  BRI_VA
  BNI_VA
  CREDIT_CARD
}

enum PaymentStatus {
  PENDING
  SETTLEMENT
  EXPIRE
  CANCEL
  DENY
  REFUND
}

model User {
  id           String    @id @default(uuid())
  email        String    @unique
  passwordHash String
  name         String
  phone        String?
  role         Role      @default(CUSTOMER)
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
  bookings     Booking[]

  @@map("users")
}

model Venue {
  id           String   @id @default(uuid())
  name         String
  slug         String   @unique
  description  String?
  address      String
  latitude     Float
  longitude    Float
  // Geometry column managed via PostGIS migration:
  // location Unsupported("geometry(Point, 4326)")?
  openingHour  Int      @default(8)   // 08:00
  closingHour  Int      @default(22)  // 22:00
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  courts       Court[]

  @@map("venues")
}

model Court {
  id           String             @id @default(uuid())
  venueId      String
  name         String             // e.g., "Lapangan 1"
  courtNumber  Int
  surfaceType  String             @default("Vinyl Badminton Mat")
  baseHourlyRate Int              @default(40000)
  isActive     Boolean            @default(true)
  createdAt    DateTime           @default(now())
  updatedAt    DateTime           @updatedAt
  venue        Venue              @relation(fields: [venueId], references: [id], onDelete: Cascade)
  bookings     Booking[]
  maintenance  MaintenanceBlock[]

  @@unique([venueId, courtNumber])
  @@map("courts")
}

model Booking {
  id              String        @id @default(uuid())
  bookingCode     String        @unique // e.g., "GB-20261104-X9A2"
  userId          String
  courtId         String
  bookingDate     DateTime      @db.Date
  startHour       Int           // e.g., 9 for 09:00
  duration        Int           // 1 to 4 hours
  endHour         Int           // startHour + duration (e.g. 11 for 11:00)
  startDateTime   DateTime      // Combined UTC timestamp for range overlap checks
  endDateTime     DateTime      // Combined UTC timestamp for range overlap checks
  hourlyRate      Int           // Snapshot rate per hour
  serviceFee      Int           @default(2000)
  totalAmount     Int           // (hourlyRate * duration) + serviceFee
  status          BookingStatus @default(PENDING_PAYMENT)
  idempotencyKey  String?       @unique
  expiresAt       DateTime      // CreatedAt + 15 minutes
  notes           String?
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  user            User          @relation(fields: [userId], references: [id])
  court           Court         @relation(fields: [courtId], references: [id])
  payment         Payment?

  @@index([courtId, bookingDate])
  @@index([userId, status])
  @@map("bookings")
}

model Payment {
  id                    String          @id @default(uuid())
  bookingId             String          @unique
  paymentCode           String          @unique // e.g., "PAY-GB-20261104-X9A2"
  provider              PaymentProvider @default(MIDTRANS)
  paymentMethod         PaymentMethod?
  status                PaymentStatus   @default(PENDING)
  grossAmount           Int
  midtransTransactionId String?         @unique
  snapToken             String?
  snapRedirectUrl       String?
  qrString              String?         // Raw QR code string if QRIS direct
  payloadJson           Json?           // Full raw webhook payload
  paidAt                DateTime?
  createdAt             DateTime        @default(now())
  updatedAt             DateTime        @updatedAt

  booking               Booking         @relation(fields: [bookingId], references: [id], onDelete: Cascade)

  @@map("payments")
}

model MaintenanceBlock {
  id        String   @id @default(uuid())
  courtId   String
  date      DateTime @db.Date
  startHour Int
  endHour   Int
  reason    String
  createdAt DateTime @default(now())
  court     Court    @relation(fields: [courtId], references: [id], onDelete: Cascade)

  @@index([courtId, date])
  @@map("maintenance_blocks")
}

model WebhookEventLog {
  id          String   @id @default(uuid())
  eventId     String   @unique // Midtrans transaction_id + status
  provider    String   @default("MIDTRANS")
  payload     Json
  processedAt DateTime @default(now())

  @@map("webhook_event_logs")
}
```

### 4.2 PostGIS & Exclusion Constraints Migration (SQL)
To ensure physical impossibility of double-booking, the following custom PostgreSQL migration is executed after initial Prisma push:

```sql
-- 1. Enable PostGIS Extension
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. Add spatial location point to venues
ALTER TABLE venues ADD COLUMN IF NOT EXISTS location geometry(Point, 4326);
UPDATE venues SET location = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326);
CREATE INDEX IF NOT EXISTS idx_venues_location ON venues USING GIST (location);

-- 3. PostgreSQL Exclusion Constraint for Overlapping Bookings
-- Prevents overlapping active bookings (PENDING_PAYMENT or CONFIRMED) on the same court
ALTER TABLE bookings 
ADD CONSTRAINT no_overlapping_bookings 
EXCLUDE USING gist (
  court_id WITH =,
  tstzrange(start_date_time, end_date_time, '[)') WITH &&
)
WHERE (status IN ('PENDING_PAYMENT', 'CONFIRMED'));
```

---

## 5. Concurrency Control & Double-Booking Prevention Strategy

A 3-tier safety net guarantees complete consistency even under extreme traffic:

```
[Incoming Booking Request]
          │
          ▼
┌────────────────────────────────────────────────────────┐
│ 1. Redis Distributed Lock (Mutex)                      │
│    Key: lock:court:{courtId}:{date}:{hour}             │
│    TTL: 10 seconds                                     │
│    Purpose: Serializes concurrent attempts for slot    │
└─────────────────────────┬──────────────────────────────┘
                          │ Acquired
                          ▼
┌────────────────────────────────────────────────────────┐
│ 2. PostgreSQL Serializable / Atomic Check              │
│    - Verifies slot not in bookings (PENDING/CONFIRMED) │
│    - Verifies slot not in maintenance_blocks           │
│    - Creates booking in PENDING_PAYMENT status         │
│    - Guaranteed by Postgres GiST Range Constraint      │
└─────────────────────────┬──────────────────────────────┘
                          │ Transaction Committed
                          ▼
┌────────────────────────────────────────────────────────┐
│ 3. Redis Slot Reservation Hold                         │
│    Key: hold:court:{courtId}:{date}:{hour}             │
│    Value: bookingId                                    │
│    TTL: 900 seconds (15 minutes)                       │
│    Purpose: Fast read cache bypass for availability    │
└────────────────────────────────────────────────────────┘
```

- If payment succeeds: Status updates to `CONFIRMED`, Redis hold is promoted or cleared (DB remains single source of truth).
- If payment expires (15 min) or user cancels: Status updates to `EXPIRED`/`CANCELLED`, freeing the range constraint immediately.

---

## 6. Payment & Webhook Lifecycle Management (Midtrans)

### 6.1 Payment Initiation Workflow
1. Client requests payment for `bookingCode`.
2. Backend validates booking is in `PENDING_PAYMENT` and `expiresAt > NOW()`.
3. Backend calls Midtrans Snap API with:
   - `order_id`: Generated `paymentCode`
   - `gross_amount`: Server-calculated total
   - `customer_details`: Authenticated user email, name, phone
   - `item_details`: Court rate breakdown + service fee
   - `expiry`: 15 minutes limit matching booking expiry
4. Midtrans returns `snapToken`, `redirect_url`, or QRIS raw payload string.
5. Backend persists `Payment` record and returns payment token/instructions to client.

### 6.2 Midtrans Webhook Reconciliation
1. **Signature Verification:**
   Verify `signature_key = SHA512(order_id + status_code + gross_amount + ServerKey)`. Discard invalid requests with 403 Forbidden.
2. **Idempotency Guard:**
   Store `eventId` in `webhook_event_logs`. If already processed, return 200 OK immediately without re-executing logic.
3. **Transaction State Machine:**
   - `capture` / `settlement` (fraud_status == 'accept'): Update Payment to `SETTLEMENT`, Booking to `CONFIRMED`, record `paidAt`.
   - `expire`: Update Payment to `EXPIRE`, Booking to `EXPIRED`.
   - `cancel` / `deny`: Update Payment to `CANCEL`/`DENY`, Booking to `CANCELLED`.
4. **Out-of-Order Recovery:** Ensure transitions only move forward (e.g., an `expire` cannot overwrite an existing `settlement`).

---

## 7. Geospatial Engine (PostGIS + Mapbox)

1. **Venue Coordinate Storage:** Stored as WGS84 coordinates and indexed spatial geometry `geometry(Point, 4326)`.
2. **Proximity Search Endpoint:**
   `GET /api/v1/venues/nearby?lat=-6.1754&lng=106.8272&radiusKm=10`
   Executes native PostGIS spatial query:
   ```sql
   SELECT id, name, address, latitude, longitude,
          ST_Distance(location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography) / 1000 AS distance_km
   FROM venues
   WHERE ST_DWithin(location, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography, :radiusMeters)
   ORDER BY distance_km ASC;
   ```
3. **Mapbox Reverse Geocoding:** Backend provides service to convert user search strings or pins into verified address metadata and geo-coordinates.

---

## 8. Detailed API Specification (REST Contract)

Base URL: `/api/v1`

### 8.1 Authentication & Profile (`/auth`)
- `POST /auth/register` — Register customer (name, email, password, phone).
- `POST /auth/login` — Authenticate customer or admin; returns JWT access token + refresh token.
- `POST /auth/refresh` — Issue new access token using valid refresh token.
- `GET /auth/me` — Return current authenticated user profile and roles.
- `POST /auth/logout` — Revoke refresh token and invalidate session.

### 8.2 Venues & Courts (`/venues`, `/courts`)
- `GET /venues` — List all active venues with operational hours and metadata.
- `GET /venues/nearby` — Find venues within radius using PostGIS.
- `GET /venues/:slug` — Venue profile with facilities, images, and courts.
- `GET /courts` — List courts filterable by `venueId`.
- `GET /courts/:id` — Court detail (surface, rate, rules).

### 8.3 Availability (`/availability`)
- `GET /availability?courtId={courtId}&date={YYYY-MM-DD}&duration={1-4}`
  - Returns array of hour slots (8 to 22) with availability status:
    `{ hour: 9, label: "09:00", isAvailable: true, price: 40000, reason: null }`
    Reasons if false: `"OCCUPIED"`, `"HELD_PENDING"`, `"MAINTENANCE"`, `"CLOSED"`.

### 8.4 Bookings (`/bookings`)
- `POST /bookings` — Create pending reservation (Atomic, Redis Lock, 15-min hold).
  - Body: `{ courtId: string, date: "YYYY-MM-DD", startHour: number, duration: number, customerNotes?: string }`
  - Response: `{ bookingCode: "GB-20261104-X9A2", status: "PENDING_PAYMENT", expiresAt: "...", summary: { hours: 2, hourlyRate: 40000, serviceFee: 2000, totalAmount: 82000 } }`
- `GET /bookings/:bookingCode` — Retrieve booking receipt and current payment status.
- `GET /me/bookings` — Paginated history of authenticated customer bookings.

### 8.5 Payments (`/payments`)
- `POST /bookings/:bookingCode/payment` — Generate Midtrans Snap Token / QRIS payload.
- `GET /payments/:paymentId/status` — Poll current payment status from backend.
- `POST /payments/webhook` — Midtrans server-to-server webhook endpoint.

### 8.6 Admin Operations (`/admin` - Protected by `ADMIN` Role Guard)
- `GET /admin/dashboard/metrics` — Today's bookings, revenue, court occupancy rate.
- `GET /admin/schedules?date={YYYY-MM-DD}` — Full court calendar with customer names and statuses.
- `POST /admin/schedules/maintenance` — Block court for maintenance/cleaning.
- `DELETE /admin/schedules/maintenance/:id` — Unblock maintenance slot.
- `POST /admin/bookings/manual` — Create offline/walk-in booking.
- `POST /admin/bookings/:bookingCode/override-status` — Force update status (e.g. manual cash payment settlement).

---

## 9. Phased Implementation Roadmap

```mermaid
gantt
    title Gajah Berlian Backend Implementation Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Foundation
    Project Scaffold & Clean Arch Rules    :2026-11-05, 3d
    Docker Compose (Postgres, PostGIS, Redis) :2026-11-08, 2d
    Prisma Schema & PostGIS Migrations      :2026-11-10, 3d
    section Phase 2: Core Domain & Auth
    Domain Entities & Ports Definition     :2026-11-13, 3d
    Auth Module (JWT, bcrypt, RBAC)        :2026-11-16, 4d
    Venue & Court Management Services      :2026-11-20, 3d
    section Phase 3: Availability & Booking
    Availability Calculation Engine        :2026-11-23, 4d
    Redis Distributed Lock & Hold Manager  :2026-11-27, 4d
    Atomic Booking Reservation Use Case    :2026-12-01, 4d
    section Phase 4: Midtrans & Webhooks
    Midtrans Snap & Core Client Adapter    :2026-12-05, 3d
    Webhook Handler & Signature Validation :2026-12-08, 4d
    Booking Expiration Scheduler (Cron)    :2026-12-12, 3d
    section Phase 5: Admin & Spatial
    Admin Dashboard & Maintenance API      :2026-12-15, 4d
    PostGIS Proximity & Mapbox Integration :2026-12-19, 3d
    section Phase 6: QA & Deployment
    Unit, Integration & E2E Testing        :2026-12-22, 5d
    Production Dockerfile & CI/CD Pipeline :2026-12-27, 3d
```

### Milestone Deliverables

#### Milestone 1: Environment & Architecture Skeleton
- Initialized NestJS project with strict TypeScript settings.
- Docker Compose configured with `postgis/postgis:16-3.4` and `redis:7-alpine`.
- Prisma configured with PostGIS extensions and initial SQL migrations for range types.
- Established layer boundaries and dependency injection tokens.

#### Milestone 2: Identity & Master Venue Management
- User entity, JWT authentication, password hashing with bcrypt.
- Venue and Court CRUD with PostGIS spatial geometry mapping.
- Seed script populating initial venue, 2 badminton courts, and default operational hours (08:00 - 22:00).

#### Milestone 3: Availability & High-Concurrency Booking Engine
- Query engine computing court slot status across real bookings and maintenance blocks.
- Redis lock adapter preventing simultaneous duplicate reservations on identical slots.
- 15-minute booking hold with automated expiration cron job.
- Customer booking history and receipt endpoint.

#### Milestone 4: Midtrans Integration & Payment Lifecycle
- Midtrans SDK adapter generating Snap tokens and QRIS payloads.
- Secure webhook listener with SHA-512 signature verification.
- Idempotent transaction log preventing double-processing of payment events.

#### Milestone 5: Admin Suite & Geolocation Features
- Admin dashboard metrics (revenue, occupancy rate, daily booking breakdown).
- Maintenance scheduling and manual override API.
- PostGIS radius query `/venues/nearby` and Mapbox reverse geocoding adapter.

#### Milestone 6: Quality Assurance, Security & Production Deployment
- Unit test suite for Domain Entities and Application Use Cases (target > 85% coverage).
- Integration test suite using Testcontainers for PostgreSQL and Redis.
- E2E testing for complete booking checkout and webhook verification flow.
- Production Multi-stage Dockerfile and deployment manifest for Railway / VPS.

---

## 10. Security, Reliability & Operational Excellence

1. **Strict CORS Policy:** Restricted strictly to registered client origins (Vite dev server, production domain, tunneling URLs).
2. **Rate Limiting:** NestJS Throttler applied to sensitive endpoints (Auth: 5 req/min, Booking Creation: 10 req/min).
3. **Data Sanitization:** Strict `ValidationPipe` with `whitelist: true`, `forbidNonWhitelisted: true`, and `transform: true`.
4. **Structured Logging:** Centralized logging with request ID correlation (Winston / Pino).
5. **Database Resiliency:** Connection pooling configured for Prisma with connection timeout guards.
