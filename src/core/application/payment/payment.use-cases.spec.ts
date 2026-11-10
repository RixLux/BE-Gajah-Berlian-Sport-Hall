import { IBookingRepository } from '../../domain/booking/ports/IBookingRepository';
import { IPaymentRepository } from '../../domain/payment/ports/IPaymentRepository';
import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';
import { IUserRepository } from '../../domain/user/ports/IUserRepository';
import { IPaymentGateway, CreateSnapTransactionParams, SnapTransactionResult } from '../ports/IPaymentGateway';
import { IWebhookLogRepository } from '../ports/IWebhookLogRepository';
import { ISlotHoldManager } from '../ports/ISlotHoldManager';
import { Booking } from '../../domain/booking/entities/Booking';
import { Payment } from '../../domain/payment/entities/Payment';
import { Court } from '../../domain/court/entities/Court';
import { User } from '../../domain/user/entities/User';
import { Email } from '../../domain/user/value-objects/Email';
import { TimeSlot } from '../../domain/booking/value-objects/TimeSlot';
import { BookingPrice } from '../../domain/booking/value-objects/BookingPrice';
import { BookingStatus } from '../../domain/booking/entities/BookingStatus';
import { PaymentStatus, PaymentMethod } from '../../domain/payment/entities/PaymentEnums';
import { CreatePaymentSessionUseCase } from './CreatePaymentSessionUseCase';
import { ProcessMidtransWebhookUseCase } from './ProcessMidtransWebhookUseCase';
import { DomainException } from '../../domain/common/DomainException';

class InMemoryPaymentRepository implements IPaymentRepository {
  private payments: Map<string, Payment> = new Map();
  async findById(id: string): Promise<Payment | null> {
    return this.payments.get(id) || null;
  }
  async findByBookingId(bookingId: string): Promise<Payment | null> {
    return Array.from(this.payments.values()).find((p) => p.bookingId === bookingId) || null;
  }
  async findByPaymentCode(paymentCode: string): Promise<Payment | null> {
    return Array.from(this.payments.values()).find((p) => p.paymentCode.value === paymentCode) || null;
  }
  async findByMidtransTransactionId(transactionId: string): Promise<Payment | null> {
    return Array.from(this.payments.values()).find((p) => p.midtransTransactionId === transactionId) || null;
  }
  async save(payment: Payment): Promise<void> {
    this.payments.set(payment.id, payment);
  }
}

class InMemoryBookingRepository implements IBookingRepository {
  private bookings: Map<string, Booking> = new Map();
  async findById(id: string): Promise<Booking | null> {
    return this.bookings.get(id) || null;
  }
  async findByCode(code: string): Promise<Booking | null> {
    return Array.from(this.bookings.values()).find((b) => b.bookingCode.value === code) || null;
  }
  async findByCourtAndDate(): Promise<Booking[]> {
    return Array.from(this.bookings.values());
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

class InMemoryCourtRepository implements ICourtRepository {
  private courts: Map<string, Court> = new Map();
  async findById(id: string): Promise<Court | null> {
    return this.courts.get(id) || null;
  }
  async findByVenueId(): Promise<Court[]> {
    return Array.from(this.courts.values());
  }
  async findAll(): Promise<Court[]> {
    return Array.from(this.courts.values());
  }
  async save(court: Court): Promise<void> {
    this.courts.set(court.id, court);
  }
  async delete(id: string): Promise<void> {
    this.courts.delete(id);
  }
}

class InMemoryUserRepository implements IUserRepository {
  private users: Map<string, User> = new Map();
  async findById(id: string): Promise<User | null> {
    return this.users.get(id) || null;
  }
  async findByEmail(): Promise<User | null> {
    return null;
  }
  async save(user: User): Promise<void> {
    this.users.set(user.id, user);
  }
  async delete(): Promise<void> {}
}

class FakePaymentGateway implements IPaymentGateway {
  public signatureValid = true;

  async createSnapTransaction(params: CreateSnapTransactionParams): Promise<SnapTransactionResult> {
    return {
      token: `snap_token_${params.orderId}`,
      redirectUrl: `https://app.midtrans.com/snap/v2/vtweb/snap_token_${params.orderId}`,
    };
  }

  verifyWebhookSignature(): boolean {
    return this.signatureValid;
  }
}

class FakeWebhookLogRepository implements IWebhookLogRepository {
  private logs: Set<string> = new Set();
  async exists(eventId: string): Promise<boolean> {
    return this.logs.has(eventId);
  }
  async record(eventId: string): Promise<void> {
    this.logs.add(eventId);
  }
}

class FakeSlotHoldManager implements ISlotHoldManager {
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

describe('Payment Use Cases', () => {
  let bookingRepo: InMemoryBookingRepository;
  let paymentRepo: InMemoryPaymentRepository;
  let courtRepo: InMemoryCourtRepository;
  let userRepo: InMemoryUserRepository;
  let paymentGateway: FakePaymentGateway;
  let webhookLogRepo: FakeWebhookLogRepository;
  let slotHoldManager: FakeSlotHoldManager;

  const fixedNow = new Date('2026-11-04T07:00:00Z');
  let idCounter = 1;
  const idGen = () => `pay-${idCounter++}`;

  beforeEach(async () => {
    bookingRepo = new InMemoryBookingRepository();
    paymentRepo = new InMemoryPaymentRepository();
    courtRepo = new InMemoryCourtRepository();
    userRepo = new InMemoryUserRepository();
    paymentGateway = new FakePaymentGateway();
    webhookLogRepo = new FakeWebhookLogRepository();
    slotHoldManager = new FakeSlotHoldManager();

    const court = Court.create('c-1', 'v-1', 'Lapangan 1', 1, 'Vinyl', 40000);
    await courtRepo.save(court);

    const user = User.create('u-1', Email.create('user@test.com'), 'hash', 'Test User');
    await userRepo.save(user);
  });

  describe('CreatePaymentSessionUseCase', () => {
    it('should create payment record and obtain Midtrans Snap token', async () => {
      const timeSlot = TimeSlot.create('2026-11-04', 9, 2, 22, fixedNow);
      const price = BookingPrice.calculate(40000, 2);
      const booking = Booking.create('b-1', 'u-1', 'c-1', timeSlot, price, undefined, null, null, fixedNow);
      await bookingRepo.save(booking);

      const useCase = new CreatePaymentSessionUseCase(
        bookingRepo,
        paymentRepo,
        courtRepo,
        userRepo,
        paymentGateway,
        idGen,
      );

      const session = await useCase.execute(booking.bookingCode.value, fixedNow);

      expect(session.bookingCode).toBe(booking.bookingCode.value);
      expect(session.grossAmount).toBe(82000);
      expect(session.snapToken).toBeDefined();
      expect(session.snapRedirectUrl).toContain('midtrans.com');

      const savedPayment = await paymentRepo.findByBookingId(booking.id);
      expect(savedPayment?.status).toBe(PaymentStatus.PENDING);
    });

    it('should throw if booking has expired', async () => {
      const timeSlot = TimeSlot.create('2026-11-04', 9, 2, 22, fixedNow);
      const price = BookingPrice.calculate(40000, 2);
      const booking = Booking.create('b-1', 'u-1', 'c-1', timeSlot, price, undefined, null, null, fixedNow);
      await bookingRepo.save(booking);

      const expiredTime = new Date(fixedNow.getTime() + 16 * 60 * 1000);
      const useCase = new CreatePaymentSessionUseCase(
        bookingRepo,
        paymentRepo,
        courtRepo,
        userRepo,
        paymentGateway,
        idGen,
      );

      await expect(useCase.execute(booking.bookingCode.value, expiredTime)).rejects.toThrow(DomainException);
    });
  });

  describe('ProcessMidtransWebhookUseCase', () => {
    it('should verify signature, settle payment, confirm booking, and record webhook log', async () => {
      const timeSlot = TimeSlot.create('2026-11-04', 9, 2, 22, fixedNow);
      const price = BookingPrice.calculate(40000, 2);
      const booking = Booking.create('b-1', 'u-1', 'c-1', timeSlot, price, undefined, null, null, fixedNow);
      await bookingRepo.save(booking);

      const sessionUseCase = new CreatePaymentSessionUseCase(
        bookingRepo,
        paymentRepo,
        courtRepo,
        userRepo,
        paymentGateway,
        idGen,
      );
      const session = await sessionUseCase.execute(booking.bookingCode.value, fixedNow);

      const webhookUseCase = new ProcessMidtransWebhookUseCase(
        paymentGateway,
        paymentRepo,
        bookingRepo,
        webhookLogRepo,
        slotHoldManager,
      );

      await webhookUseCase.execute(
        {
          order_id: session.paymentCode,
          status_code: '200',
          gross_amount: '82000.00',
          signature_key: 'valid-signature',
          transaction_status: 'settlement',
          transaction_id: 'midtrans-trx-999',
          payment_type: 'qris',
        },
        fixedNow,
      );

      const updatedPayment = await paymentRepo.findByPaymentCode(session.paymentCode);
      const updatedBooking = await bookingRepo.findById(booking.id);

      expect(updatedPayment?.status).toBe(PaymentStatus.SETTLEMENT);
      expect(updatedPayment?.paymentMethod).toBe(PaymentMethod.QRIS);
      expect(updatedBooking?.status).toBe(BookingStatus.CONFIRMED);

      // Verify webhook log is recorded
      const logExists = await webhookLogRepo.exists('midtrans-trx-999:settlement');
      expect(logExists).toBe(true);
    });

    it('should reject webhook with invalid signature', async () => {
      paymentGateway.signatureValid = false;

      const webhookUseCase = new ProcessMidtransWebhookUseCase(
        paymentGateway,
        paymentRepo,
        bookingRepo,
        webhookLogRepo,
        slotHoldManager,
      );

      await expect(
        webhookUseCase.execute({
          order_id: 'PAY-ANY',
          status_code: '200',
          gross_amount: '82000.00',
          signature_key: 'forged-signature',
          transaction_status: 'settlement',
          transaction_id: 'trx-1',
        }),
      ).rejects.toThrow('Invalid Midtrans webhook signature.');
    });
  });
});
