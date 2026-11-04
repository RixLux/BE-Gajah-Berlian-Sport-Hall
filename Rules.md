# 📐 Clean Architecture Development Rules & Standards

## 1. Architectural Philosophy & Core Tenets

All backend development in **Gajah Berlian Sport Hall** strictly adheres to the principles of **Clean Architecture** (Robert C. Martin) and **Ports & Adapters (Hexagonal Architecture)** adapted for the **NestJS** ecosystem.

### The Golden Dependency Rule
> **Source code dependencies must only point inward, toward higher-level policies.**
> Nothing in an inner circle can know anything at all about something in an outer circle. In particular, the name of something declared in an outer circle must not be mentioned by the code in an inner circle.

```
┌─────────────────────────────────────────────────────────────┐
│                   4. Presentation Layer                     │
│        (Controllers, Webhooks, Guards, DTOs, Pipes)         │
│  ┌───────────────────────────────────────────────────────┐  │
│  │               3. Infrastructure Layer                 │  │
│  │     (Prisma Repos, Redis Lock, Midtrans, Mapbox)      │  │
│  │  ┌─────────────────────────────────────────────────┐  │  │
│  │  │              2. Application Layer               │  │  │
│  │  │      (Use Cases, Commands, Queries, Ports)      │  │  │
│  │  │  ┌───────────────────────────────────────────┐  │  │  │
│  │  │  │             1. Domain Layer               │  │  │  │
│  │  │  │    (Entities, Value Objects, Exceptions)  │  │  │  │
│  │  │  └───────────────────────────────────────────┘  │  │  │
│  │  └─────────────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Standard Directory & Module Organization

The codebase must strictly adhere to the following tree structure:

```text
src/
├── core/
│   ├── domain/                         # Layer 1: Enterprise Business Rules
│   │   ├── common/                     # Base Entity, Value Object, DomainEvent
│   │   ├── booking/                    # Booking aggregate, BookingStatus, rules
│   │   │   ├── entities/
│   │   │   ├── value-objects/
│   │   │   ├── exceptions/
│   │   │   └── ports/                  # IBookingRepository.ts
│   │   ├── court/                      # Court, Venue, OperationalHours
│   │   │   ├── entities/
│   │   │   ├── exceptions/
│   │   │   └── ports/                  # ICourtRepository.ts, IVenueRepository.ts
│   │   ├── payment/                    # Payment aggregate, PaymentStatus
│   │   │   ├── entities/
│   │   │   └── ports/                  # IPaymentRepository.ts
│   │   └── user/                       # User entity, Role
│   │       ├── entities/
│   │       └── ports/                  # IUserRepository.ts
│   │
│   └── application/                    # Layer 2: Application Business Rules (Use Cases)
│       ├── common/                     # Base Use Case, IUnitOfWork, Result<T>
│       ├── booking/                    # Booking Use Cases
│       │   ├── commands/               # CreateBookingCommand, CancelBookingCommand
│       │   ├── queries/                # GetBookingByCodeQuery, GetCustomerBookingsQuery
│       │   └── dtos/
│       ├── availability/               # CheckAvailabilityQuery
│       ├── payment/                    # ProcessMidtransWebhookCommand, CreatePaymentTokenCommand
│       └── ports/                      # Outbound service abstractions
│           ├── ILockManager.ts         # Distributed lock port (Redis)
│           ├── IPaymentGateway.ts      # Payment client port (Midtrans)
│           ├── IGeocodingService.ts    # Geospatial port (Mapbox)
│           └── ITokenService.ts        # JWT token generation port
│
├── infrastructure/                     # Layer 3: Adapters & Framework Details
│   ├── database/
│   │   ├── prisma/                     # PrismaClientService, Schema, Migrations
│   │   └── repositories/               # Prisma implementations of domain ports
│   │       ├── PrismaBookingRepository.ts
│   │       ├── PrismaCourtRepository.ts
│   │       └── PrismaUserRepository.ts
│   ├── cache/
│   │   ├── redis/                      # RedisClientService
│   │   └── RedisLockManager.ts         # Implements ILockManager
│   ├── payment/
│   │   └── midtrans/                   # MidtransPaymentGateway (Implements IPaymentGateway)
│   ├── geocoding/
│   │   └── mapbox/                     # MapboxGeocodingService (Implements IGeocodingService)
│   └── auth/
│       └── JwtTokenService.ts          # Implements ITokenService
│
└── presentation/                       # Layer 4: Driving / Inbound Adapters
    ├── http/
    │   ├── common/                     # GlobalFilters, Interceptors, Decorators
    │   ├── controllers/                # AuthController, BookingController, etc.
    │   ├── dtos/                       # Request/Response DTOs with class-validator
    │   └── guards/                     # JwtAuthGuard, RolesGuard
    └── webhooks/
        └── MidtransWebhookController.ts# Midtrans callback ingress
```

---

## 3. Strict Layer Boundaries & Rules of Engagement

### 3.1 Layer 1: Domain Layer (`src/core/domain`)
- **Zero Framework Footprint:** Never import `@nestjs/*`, `@prisma/client`, `axios`, `express`, or external libraries into this layer. Only pure TypeScript and Node standard primitives are permitted.
- **Rich Domain Entities:** Entities must encapsulate state and enforce invariants.
  - *Forbidden:* Anemic models with public getters and setters without validation.
  - *Required:* Factory methods (e.g., `Booking.create(...)`) and mutating methods that validate business rules (e.g., `booking.confirmPayment()`, `booking.cancel()`).
- **Value Objects:** Model immutable business concepts (e.g., `BookingDuration`, `BookingCode`, `Money`, `TimeSlot`).
- **Domain Exceptions:** Throw specific domain errors (e.g., `CourtSlotUnavailableException`, `InvalidBookingDurationException`).
- **Port Interfaces:** Declare repository interfaces here (e.g., `IBookingRepository`). Entities depend on abstract interfaces, never on implementations.

### 3.2 Layer 2: Application Layer (`src/core/application`)
- **Use Case Driven:** Each business scenario is an independent use case or Command/Query Handler (e.g., `CreateBookingUseCase`).
- **Input / Output Independence:**
  - Accepts Application Command/Query objects, **never** raw HTTP `Request` or controller parameters.
  - Returns Domain Entities or Application DTOs, **never** HTTP `Response` or framework wrappers.
- **Dependency Inversion:**
  - Interacts with infrastructure exclusively via **Ports** (interfaces).
  - Outbound ports (e.g., `ILockManager`, `IPaymentGateway`, `IUnitOfWork`) live in `src/core/application/ports`.
- **Transaction Coordination:** Orchestrates domain entities, calls repositories, and coordinates transactions using `IUnitOfWork` without referencing database drivers directly.

### 3.3 Layer 3: Infrastructure Layer (`src/infrastructure`)
- **Implementation of Abstractions:** Concrete classes implementing interfaces declared in Domain and Application layers.
  - `PrismaBookingRepository` implements `IBookingRepository`.
  - `RedisLockManager` implements `ILockManager`.
  - `MidtransPaymentGateway` implements `IPaymentGateway`.
- **Mapping Requirement:** Infrastructure repositories **must always** map database models (Prisma models) to Domain Entities when loading, and map Domain Entities to persistence payloads when saving.
  - *Rule:* Never leak Prisma-generated types (`Prisma.BookingCreateInput`, etc.) into the Domain or Application layers.

### 3.4 Layer 4: Presentation Layer (`src/presentation`)
- **Thin Controllers:** Controllers only:
  1. Receive and validate HTTP requests via DTOs (`ValidationPipe`).
  2. Map Presentation DTOs into Application Commands/Queries.
  3. Invoke the corresponding Use Case.
  4. Map the Use Case result into an HTTP response DTO.
- **No Business Logic:** Controllers must not calculate totals, validate court hours, or query repositories directly.
- **Guards & Interceptors:** Handle security (JWT, RBAC), request tracing, response formatting, and error mapping.

---

## 4. Dependency Injection & Token Standards in NestJS

To preserve the Dependency Inversion Principle, interfaces cannot be directly injected because TypeScript interfaces are erased at runtime.

### Standard Injection Tokens
Define constant symbols or strings for all port tokens:

```typescript
// src/core/domain/booking/ports/IBookingRepository.ts
export const BOOKING_REPOSITORY = Symbol('BOOKING_REPOSITORY');

export interface IBookingRepository {
  findById(id: string): Promise<Booking | null>;
  findByCode(code: string): Promise<Booking | null>;
  save(booking: Booking): Promise<void>;
}
```

```typescript
// src/core/application/ports/ILockManager.ts
export const LOCK_MANAGER = Symbol('LOCK_MANAGER');

export interface ILockManager {
  acquireLock(key: string, ttlMs: number): Promise<string | null>;
  releaseLock(key: string, lockValue: string): Promise<boolean>;
}
```

### NestJS Module Wiring
Bind interfaces to implementations in Infrastructure and Feature modules:

```typescript
// src/infrastructure/booking/booking-infrastructure.module.ts
@Module({
  providers: [
    {
      provide: BOOKING_REPOSITORY,
      useClass: PrismaBookingRepository,
    },
    {
      provide: LOCK_MANAGER,
      useClass: RedisLockManager,
    },
  ],
  exports: [BOOKING_REPOSITORY, LOCK_MANAGER],
})
export class BookingInfrastructureModule {}
```

### Use Case Injection
Inject dependencies using `@Inject(TOKEN)`:

```typescript
// src/core/application/booking/commands/CreateBookingUseCase.ts
@Injectable()
export class CreateBookingUseCase {
  constructor(
    @Inject(BOOKING_REPOSITORY)
    private readonly bookingRepo: IBookingRepository,
    @Inject(LOCK_MANAGER)
    private readonly lockManager: ILockManager,
    @Inject(PAYMENT_GATEWAY)
    private readonly paymentGateway: IPaymentGateway,
  ) {}

  async execute(command: CreateBookingCommand): Promise<BookingResultDto> {
    // Application business logic here
  }
}
```

---

## 5. Data Mapping & Immutability Rules

```
[HTTP Request DTO]
        │
        ▼ (Presentation Mapper)
[Application Command]
        │
        ▼ (Use Case -> Domain Factory)
[Domain Entity]
        │
        ▼ (Infrastructure Data Mapper)
[Database / Prisma Record]
```

1. **Isolation of Models:**
   - Presentation DTO $\neq$ Domain Entity $\neq$ Prisma Schema.
   - Separate mappers are mandatory:
     - `BookingMapper.toDomain(prismaBooking): Booking`
     - `BookingMapper.toPersistence(booking): Prisma.BookingUncheckedCreateInput`
     - `BookingResponseDto.fromDomain(booking): BookingResponseDto`
2. **Immutability of Identifiers & Timestamps:**
   - IDs, booking codes, and timestamps must never be modified by presentation input.
   - All state mutations must occur via explicit entity domain methods.

---

## 6. Error Handling & Exception Taxonomy

Errors must never be exposed as raw database exceptions or unhandled 500 crashes.

### 6.1 Hierarchy
```
Error
 └── DomainException (base)
      ├── CourtSlotUnavailableException
      ├── InvalidBookingDurationException
      ├── BookingAlreadyExpiredException
      └── PaymentVerificationFailedException
```

### 6.2 Global Exception Filter (`AllExceptionsFilter`)
A global NestJS exception filter intercepts all errors and maps them to standard RFC 7807 problem details:

| Exception Type | Target HTTP Status | Response Shape |
| :--- | :--- | :--- |
| `CourtSlotUnavailableException` | `409 Conflict` | `{ statusCode: 409, error: "CONFLICT", message: "Slot already booked", code: "SLOT_UNAVAILABLE" }` |
| `EntityNotFoundException` | `404 Not Found` | `{ statusCode: 404, error: "NOT_FOUND", message: "Booking code not found", code: "RESOURCE_NOT_FOUND" }` |
| `DomainValidationException` | `422 Unprocessable`| `{ statusCode: 422, error: "UNPROCESSABLE", message: "Duration exceeds limit", code: "INVALID_DOMAIN_STATE" }`|
| `UnauthorizedException` | `401 Unauthorized` | `{ statusCode: 401, error: "UNAUTHORIZED", message: "Token expired or missing" }` |
| `PrismaClientKnownRequestError` | `400 / 409` | Sanitized message, zero internal SQL or table names leaked |
| Unhandled Exceptions | `500 Server Error` | Masked generic error; detailed stack trace logged internally with request ID |

---

## 7. Concurrency & Transaction Management Rules

1. **Distributed Lock Contract:**
   - Any state-altering operation on a court time slot must acquire a Redis lock matching `lock:court:{courtId}:{date}:{hour}` before invoking database transactions.
   - Lock must always be released in a `finally` block or handled with an automated `withLock` wrapper.
2. **Transaction Scoping:**
   - Transactions must be as short as possible.
   - Do **NOT** perform third-party HTTP network calls (e.g., Midtrans API calls, Mapbox geocoding) inside an open database transaction.
   - Sequence:
     1. Acquire Lock.
     2. Open DB Transaction $\rightarrow$ Check slot $\rightarrow$ Insert pending booking $\rightarrow$ Commit.
     3. Perform external HTTP call to Payment Gateway.
     4. Release Lock.

---

## 8. Testing Pyramid & Verification Standards

```
       ▲
      / \     E2E Tests (~10%)
     /   \    - Full API flows, Supertest, Webhooks
    /─────\
   /       \   Integration Tests (~30%)
  /         \  - Repositories, Redis locks, Testcontainers
 /───────────\
/             \  Unit Tests (~60%)
/               \ - Pure Domain Entities, Use Cases with Mocks
─────────────────
```

### 8.1 Unit Tests (`*.spec.ts`)
- Target: Domain Entities, Value Objects, and Application Use Cases.
- Requirement: Zero external dependencies, no database, no network.
- Mock all ports using plain Jest mock objects or test doubles.
- Execution speed: Entire unit test suite must run under 5 seconds.

### 8.2 Integration Tests (`*.integration-spec.ts`)
- Target: `Prisma*Repository`, `RedisLockManager`.
- Test against real PostgreSQL + PostGIS and Redis instances (via Docker or Testcontainers).
- Verify constraints, SQL range overlaps, and query performance.

### 8.3 E2E Tests (`test/*.e2e-spec.ts`)
- Target: Full NestJS application bootstrap using `supertest`.
- Test complete flows:
  - Register $\rightarrow$ Login $\rightarrow$ Query Availability $\rightarrow$ Create Booking $\rightarrow$ Midtrans Webhook Simulation $\rightarrow$ Receipt Verification.

### 8.4 Quality Gates
- **Code Coverage:** Minimum **85%** branch and line coverage for `src/core/domain` and `src/core/application`.
- **Zero Type Warnings:** `tsc --noEmit` must pass without any warnings or `@ts-ignore` suppressions.

---

## 9. Coding Conventions & Code Hygiene

1. **Naming Conventions:**
   - Files: `kebab-case` with type suffix: `create-booking.use-case.ts`, `booking.entity.ts`, `prisma-booking.repository.ts`.
   - Classes & Types: `PascalCase`: `CreateBookingUseCase`, `BookingEntity`.
   - Interfaces: `PascalCase` prefixed with `I`: `IBookingRepository`, `IPaymentGateway`.
   - Methods & Variables: `camelCase`: `calculateTotalPrice()`, `bookingCode`.
   - Constants & Tokens: `UPPER_SNAKE_CASE`: `BOOKING_REPOSITORY`, `DEFAULT_SERVICE_FEE`.
2. **TypeScript Strictness:**
   - `"strict": true`, `"noImplicitAny": true`, `"strictNullChecks": true` in `tsconfig.json`.
   - Forbid `any`. Always use typed interfaces, `unknown`, or generic constraints.
3. **Environment Security:**
   - Never commit `.env` or credentials.
   - Validate environment variables at boot using `@nestjs/config` with a Joi / Zod validation schema.
4. **Git & Commit Standards:**
   - Follow Conventional Commits:
     - `feat(booking): implement atomic slot reservation use case`
     - `fix(payment): prevent duplicate midtrans webhook processing`
     - `refactor(court): extract time slot value object`
     - `test(e2e): add double-booking race condition test suite`
     - `docs(api): update swagger response models for availability`
