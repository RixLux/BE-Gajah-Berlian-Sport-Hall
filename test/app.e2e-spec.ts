import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
const request = require('supertest');
import * as crypto from 'crypto';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/presentation/http/common/AllExceptionsFilter';
import { ResponseInterceptor } from '../src/presentation/http/common/ResponseInterceptor';
import { USER_REPOSITORY, IUserRepository } from '../src/core/domain/user/ports/IUserRepository';
import { COURT_REPOSITORY, ICourtRepository } from '../src/core/domain/court/ports/ICourtRepository';
import { VENUE_REPOSITORY, IVenueRepository } from '../src/core/domain/court/ports/IVenueRepository';
import { BOOKING_REPOSITORY, IBookingRepository } from '../src/core/domain/booking/ports/IBookingRepository';
import { PAYMENT_REPOSITORY, IPaymentRepository } from '../src/core/domain/payment/ports/IPaymentRepository';
import { WEBHOOK_LOG_REPOSITORY, IWebhookLogRepository } from '../src/core/application/ports/IWebhookLogRepository';
import { MAINTENANCE_REPOSITORY, IMaintenanceRepository } from '../src/core/application/ports/IMaintenanceRepository';
import { LOCK_MANAGER, ILockManager } from '../src/core/application/ports/ILockManager';
import { SLOT_HOLD_MANAGER, ISlotHoldManager } from '../src/core/application/ports/ISlotHoldManager';
import { PrismaService } from '../src/infrastructure/database/prisma/prisma.service';
import { RedisService } from '../src/infrastructure/cache/redis/redis.service';
import { Venue } from '../src/core/domain/court/entities/Venue';
import { Court } from '../src/core/domain/court/entities/Court';
import { User } from '../src/core/domain/user/entities/User';
import { Role } from '../src/core/domain/user/entities/Role';
import { Booking } from '../src/core/domain/booking/entities/Booking';
import { Payment } from '../src/core/domain/payment/entities/Payment';
import { Coordinates } from '../src/core/domain/court/value-objects/Coordinates';
import { OperationalHours } from '../src/core/domain/court/value-objects/OperationalHours';

class E2EVenueRepo implements IVenueRepository {
  private venues: Venue[] = [
    Venue.create(
      'venue-gb-01',
      'Gajah Berlian Sport Hall',
      'gajah-berlian-sport-hall',
      'Jl. Colombo No. 1, Yogyakarta',
      Coordinates.create(-7.7745, 110.3842),
      OperationalHours.create(8, 22),
      'Pusat Bulutangkis Premium Sleman',
      true,
    ),
  ];

  async findById(id: string): Promise<Venue | null> {
    return this.venues.find((v) => v.id === id) || null;
  }

  async findBySlug(slug: string): Promise<Venue | null> {
    return this.venues.find((v) => v.slug === slug) || null;
  }

  async findAllActive(): Promise<Venue[]> {
    return this.venues.filter((v) => v.isActive);
  }

  async save(venue: Venue): Promise<void> {
    const idx = this.venues.findIndex((v) => v.id === venue.id);
    if (idx >= 0) this.venues[idx] = venue;
    else this.venues.push(venue);
  }
}

class E2ECourtRepo implements ICourtRepository {
  private courts: Court[] = [
    Court.create('court-01', 'venue-gb-01', 'Lapangan 1 (Badminton)', 1, 'Synthetic Vinyl', 40000, true),
    Court.create('court-02', 'venue-gb-01', 'Lapangan 2 (Badminton)', 2, 'Synthetic Vinyl', 40000, true),
  ];

  async findById(id: string): Promise<Court | null> {
    return this.courts.find((c) => c.id === id) || null;
  }

  async findByVenueId(venueId: string): Promise<Court[]> {
    return this.courts.filter((c) => c.venueId === venueId && c.isActive);
  }

  async findAll(): Promise<Court[]> {
    return this.courts.filter((c) => c.isActive);
  }

  async save(court: Court): Promise<void> {
    const idx = this.courts.findIndex((c) => c.id === court.id);
    if (idx >= 0) this.courts[idx] = court;
    else this.courts.push(court);
  }

  async delete(id: string): Promise<void> {
    this.courts = this.courts.filter((c) => c.id !== id);
  }
}

class E2EUserRepo implements IUserRepository {
  private users: Map<string, User> = new Map();

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) || null;
  }

  async findByEmail(email: string): Promise<User | null> {
    for (const u of this.users.values()) {
      if (u.email.value === email.toLowerCase()) return u;
    }
    return null;
  }

  async save(user: User): Promise<void> {
    this.users.set(user.id, user);
  }

  async delete(id: string): Promise<void> {
    this.users.delete(id);
  }
}

class E2EBookingRepo implements IBookingRepository {
  private bookings: Map<string, Booking> = new Map();

  async findById(id: string): Promise<Booking | null> {
    return this.bookings.get(id) || null;
  }

  async findByCode(code: string): Promise<Booking | null> {
    for (const b of this.bookings.values()) {
      if (b.bookingCode.value === code) return b;
    }
    return null;
  }

  async findByCourtAndDate(courtId: string, date: Date): Promise<Booking[]> {
    const targetDateStr = date.toISOString().split('T')[0];
    return Array.from(this.bookings.values()).filter(
      (b) => b.courtId === courtId && b.timeSlot.bookingDate.toISOString().split('T')[0] === targetDateStr && (b.status === 'PENDING_PAYMENT' || b.status === 'CONFIRMED'),
    );
  }

  async findByUserId(userId: string): Promise<Booking[]> {
    return Array.from(this.bookings.values()).filter((b) => b.userId === userId);
  }

  async findExpiredPendingBookings(): Promise<Booking[]> {
    return [];
  }

  async findAll(): Promise<Booking[]> {
    return Array.from(this.bookings.values());
  }

  async save(booking: Booking): Promise<void> {
    this.bookings.set(booking.id, booking);
  }

  async count(): Promise<number> {
    return this.bookings.size;
  }
}

class E2EPaymentRepo implements IPaymentRepository {
  private payments: Map<string, Payment> = new Map();

  async findById(id: string): Promise<Payment | null> {
    return this.payments.get(id) || null;
  }

  async findByBookingId(bookingId: string): Promise<Payment | null> {
    for (const p of this.payments.values()) {
      if (p.bookingId === bookingId) return p;
    }
    return null;
  }

  async findByPaymentCode(paymentCode: string): Promise<Payment | null> {
    for (const p of this.payments.values()) {
      if (p.paymentCode.value === paymentCode) return p;
    }
    return null;
  }

  async findByMidtransTransactionId(transactionId: string): Promise<Payment | null> {
    for (const p of this.payments.values()) {
      if (p.midtransTransactionId === transactionId) return p;
    }
    return null;
  }

  async save(payment: Payment): Promise<void> {
    this.payments.set(payment.id, payment);
  }
}

class E2EMaintenanceRepo implements IMaintenanceRepository {
  async findByCourtAndDate(): Promise<any[]> {
    return [];
  }
  async save(): Promise<void> {}
  async delete(): Promise<void> {}
}

class E2EWebhookLogRepo implements IWebhookLogRepository {
  private logs: Set<string> = new Set();

  async exists(eventId: string): Promise<boolean> {
    return this.logs.has(eventId);
  }

  async record(eventId: string): Promise<void> {
    this.logs.add(eventId);
  }
}

class E2ELockManager implements ILockManager {
  async acquireLock(): Promise<string | null> {
    return `e2e_lock_token_${Date.now()}`;
  }

  async releaseLock(): Promise<boolean> {
    return true;
  }
}

class E2ESlotHoldManager implements ISlotHoldManager {
  async holdSlots(): Promise<boolean> {
    return true;
  }

  async releaseHold(): Promise<void> {}

  async isAnySlotHeld(): Promise<boolean> {
    return false;
  }

  async getHeldHoursForCourtAndDate(): Promise<number[]> {
    return [];
  }
}

describe('Gajah Berlian Sport Hall API (e2e)', () => {
  let app: INestApplication;
  let testCourtId: string = 'court-01';
  let authToken: string;
  let testBookingCode: string;
  let createdPaymentCode: string;
  const testCustomerEmail = 'e2e_customer@example.com';
  const testCustomerPassword = 'SecurePassword123!';

  beforeAll(async () => {
    const mockPrisma = {
      $connect: jest.fn().mockResolvedValue(undefined),
      $disconnect: jest.fn().mockResolvedValue(undefined),
      $queryRaw: jest.fn().mockResolvedValue([{ 1: 1 }]),
      onModuleInit: jest.fn().mockResolvedValue(undefined),
      enableShutdownHooks: jest.fn().mockResolvedValue(undefined),
    };

    const mockRedis = {
      getClient: jest.fn().mockReturnValue({
        status: 'ready',
        ping: jest.fn().mockResolvedValue('PONG'),
      }),
      onModuleInit: jest.fn().mockResolvedValue(undefined),
      onModuleDestroy: jest.fn().mockResolvedValue(undefined),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideProvider(RedisService)
      .useValue(mockRedis)
      .overrideProvider(VENUE_REPOSITORY)
      .useClass(E2EVenueRepo)
      .overrideProvider(COURT_REPOSITORY)
      .useClass(E2ECourtRepo)
      .overrideProvider(USER_REPOSITORY)
      .useClass(E2EUserRepo)
      .overrideProvider(BOOKING_REPOSITORY)
      .useClass(E2EBookingRepo)
      .overrideProvider(PAYMENT_REPOSITORY)
      .useClass(E2EPaymentRepo)
      .overrideProvider(MAINTENANCE_REPOSITORY)
      .useClass(E2EMaintenanceRepo)
      .overrideProvider(WEBHOOK_LOG_REPOSITORY)
      .useClass(E2EWebhookLogRepo)
      .overrideProvider(LOCK_MANAGER)
      .useClass(E2ELockManager)
      .overrideProvider(SLOT_HOLD_MANAGER)
      .useClass(E2ESlotHoldManager)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());

    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  // 1. Healthcheck
  describe('GET /api/v1/health', () => {
    it('should return health status', async () => {
      const res = await (request as any)(app.getHttpServer())
        .get('/api/v1/health')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('healthy');
      expect(res.body.data.checks.database).toBe('UP');
    });
  });

  // 2. Venues & Courts Discovery
  describe('Venues & Courts API', () => {
    it('GET /api/v1/venues should return list of active venues', async () => {
      const res = await (request as any)(app.getHttpServer())
        .get('/api/v1/venues')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data[0].name).toContain('Gajah Berlian');
    });

    it('GET /api/v1/courts should return courts list', async () => {
      const res = await (request as any)(app.getHttpServer())
        .get('/api/v1/courts')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      testCourtId = res.body.data[0].id;
    });
  });

  // 3. Availability Matrix
  describe('GET /api/v1/availability', () => {
    it('should return 24-hour slot availability for a court', async () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const dateStr = tomorrow.toISOString().split('T')[0];

      const res = await (request as any)(app.getHttpServer())
        .get(`/api/v1/availability?courtId=${testCourtId}&date=${dateStr}&duration=1`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.courtId).toBe(testCourtId);
      expect(Array.isArray(res.body.data.slots)).toBe(true);
      expect(res.body.data.slots.length).toBe(14); // 08:00 to 22:00
    });
  });

  // 4. Customer Authentication Flow
  describe('Customer Authentication API', () => {
    it('POST /api/v1/auth/register should create a new customer account', async () => {
      const res = await (request as any)(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: testCustomerEmail,
          password: testCustomerPassword,
          name: 'E2E Test Customer',
          phone: '081234567890',
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(testCustomerEmail);
      expect(res.body.data.tokens.accessToken).toBeDefined();
    });

    it('POST /api/v1/auth/login should authenticate the user and return tokens', async () => {
      const res = await (request as any)(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: testCustomerEmail,
          password: testCustomerPassword,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.tokens.accessToken).toBeDefined();
      authToken = res.body.data.tokens.accessToken;
    });

    it('GET /api/v1/auth/me should return authenticated profile', async () => {
      const res = await (request as any)(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe(testCustomerEmail);
      expect(res.body.data.role).toBe(Role.CUSTOMER);
    });
  });

  // 5. Booking Reservation Lifecycle
  describe('Booking Lifecycle API', () => {
    const bookingDate = new Date();
    bookingDate.setDate(bookingDate.getDate() + 5);
    const dateStr = bookingDate.toISOString().split('T')[0];

    it('POST /api/v1/bookings should create a pending booking reservation', async () => {
      const res = await (request as any)(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          courtId: testCourtId,
          date: dateStr,
          startHour: 14,
          duration: 2,
          notes: 'E2E Test Reservation',
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.bookingCode).toBeDefined();
      expect(res.body.data.status).toBe('PENDING_PAYMENT');
      expect(res.body.data.totalAmount).toBe(82000); // (40000 * 2) + 2000
      testBookingCode = res.body.data.bookingCode;
    });

    it('GET /api/v1/bookings/:bookingCode should retrieve booking details', async () => {
      const res = await (request as any)(app.getHttpServer())
        .get(`/api/v1/bookings/${testBookingCode}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.bookingCode).toBe(testBookingCode);
      expect(res.body.data.status).toBe('PENDING_PAYMENT');
    });

    it('GET /api/v1/me/bookings should list bookings for the authenticated customer', async () => {
      const res = await (request as any)(app.getHttpServer())
        .get('/api/v1/me/bookings')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.some((b: any) => b.bookingCode === testBookingCode)).toBe(true);
    });

    it('POST /api/v1/bookings/:bookingCode/payment should initiate payment', async () => {
      const res = await (request as any)(app.getHttpServer())
        .post(`/api/v1/bookings/${testBookingCode}/payment`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.paymentCode).toBeDefined();
      createdPaymentCode = res.body.data.paymentCode;
    });

    it('POST /api/v1/payments/webhook should handle settlement and confirm booking', async () => {
      const serverKey = process.env.MIDTRANS_SERVER_KEY || 'SB-Mid-server-test-key-mock-mode';
      const orderId = createdPaymentCode;
      const statusCode = '200';
      const grossAmount = '82000.00';
      const signatureRaw = `${orderId}${statusCode}${grossAmount}${serverKey}`;
      const signatureKey = crypto.createHash('sha512').update(signatureRaw).digest('hex');

      const webhookPayload = {
        order_id: orderId,
        status_code: statusCode,
        gross_amount: grossAmount,
        signature_key: signatureKey,
        transaction_status: 'settlement',
        payment_type: 'qris',
        transaction_id: `tx-${Date.now()}`,
        transaction_time: new Date().toISOString(),
      };

      const res = await (request as any)(app.getHttpServer())
        .post('/api/v1/payments/webhook')
        .send(webhookPayload)
        .expect(200);

      expect(res.body.success).toBe(true);

      // Verify booking is now CONFIRMED
      const checkRes = await (request as any)(app.getHttpServer())
        .get(`/api/v1/bookings/${testBookingCode}`)
        .expect(200);

      expect(checkRes.body.data.status).toBe('CONFIRMED');
    });
  });
});
