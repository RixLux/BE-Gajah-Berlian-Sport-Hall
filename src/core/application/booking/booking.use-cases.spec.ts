import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';
import { IVenueRepository } from '../../domain/court/ports/IVenueRepository';
import { IBookingRepository } from '../../domain/booking/ports/IBookingRepository';
import { ILockManager } from '../ports/ILockManager';
import { ISlotHoldManager } from '../ports/ISlotHoldManager';
import { IMaintenanceRepository, MaintenanceBlockRecord } from '../ports/IMaintenanceRepository';
import { Venue } from '../../domain/court/entities/Venue';
import { Court } from '../../domain/court/entities/Court';
import { Booking } from '../../domain/booking/entities/Booking';
import { BookingStatus } from '../../domain/booking/entities/BookingStatus';
import { Coordinates } from '../../domain/court/value-objects/Coordinates';
import { OperationalHours } from '../../domain/court/value-objects/OperationalHours';
import { CreateBookingReservationUseCase } from './commands/CreateBookingReservationUseCase';
import { CancelBookingUseCase } from './commands/CancelBookingUseCase';
import { ExpireStaleBookingsUseCase } from './commands/ExpireStaleBookingsUseCase';
import { CourtSlotUnavailableException } from '../../domain/booking/exceptions/BookingExceptions';

class InMemoryCourtRepository implements ICourtRepository {
  private courts: Map<string, Court> = new Map();
  async findById(id: string): Promise<Court | null> {
    return this.courts.get(id) || null;
  }
  async findByVenueId(venueId: string): Promise<Court[]> {
    return Array.from(this.courts.values()).filter((c) => c.venueId === venueId);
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

class InMemoryVenueRepository implements IVenueRepository {
  private venues: Map<string, Venue> = new Map();
  async findById(id: string): Promise<Venue | null> {
    return this.venues.get(id) || null;
  }
  async findBySlug(slug: string): Promise<Venue | null> {
    return Array.from(this.venues.values()).find((v) => v.slug === slug) || null;
  }
  async findAllActive(): Promise<Venue[]> {
    return Array.from(this.venues.values()).filter((v) => v.isActive);
  }
  async save(venue: Venue): Promise<void> {
    this.venues.set(venue.id, venue);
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
  async findByCourtAndDate(courtId: string, date: Date): Promise<Booking[]> {
    return Array.from(this.bookings.values()).filter((b) => {
      return b.courtId === courtId && b.timeSlot.bookingDate.toDateString() === date.toDateString();
    });
  }
  async findByUserId(userId: string): Promise<Booking[]> {
    return Array.from(this.bookings.values()).filter((b) => b.userId === userId);
  }
  async findExpiredPendingBookings(cutoffTime: Date): Promise<Booking[]> {
    return Array.from(this.bookings.values()).filter((b) => b.isExpired(cutoffTime));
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

class FakeLockManager implements ILockManager {
  private locks: Set<string> = new Set();
  public shouldFailAcquisition = false;

  async acquireLock(key: string): Promise<string | null> {
    if (this.shouldFailAcquisition || this.locks.has(key)) {
      return null;
    }
    this.locks.add(key);
    return `token_${key}`;
  }

  async releaseLock(key: string): Promise<boolean> {
    this.locks.delete(key);
    return true;
  }
}

class FakeSlotHoldManager implements ISlotHoldManager {
  private holds: Map<string, string> = new Map();

  async holdSlots(courtId: string, date: string, startHour: number, duration: number, bookingId: string): Promise<boolean> {
    for (let i = 0; i < duration; i++) {
      this.holds.set(`${courtId}:${date}:${startHour + i}`, bookingId);
    }
    return true;
  }

  async releaseHold(courtId: string, date: string, startHour: number, duration: number): Promise<void> {
    for (let i = 0; i < duration; i++) {
      this.holds.delete(`${courtId}:${date}:${startHour + i}`);
    }
  }

  async isAnySlotHeld(courtId: string, date: string, startHour: number, duration: number): Promise<boolean> {
    for (let i = 0; i < duration; i++) {
      if (this.holds.has(`${courtId}:${date}:${startHour + i}`)) {
        return true;
      }
    }
    return false;
  }

  async getHeldHoursForCourtAndDate(courtId: string, date: string): Promise<number[]> {
    const prefix = `${courtId}:${date}:`;
    const hours: number[] = [];
    for (const key of this.holds.keys()) {
      if (key.startsWith(prefix)) {
        hours.push(Number(key.replace(prefix, '')));
      }
    }
    return hours;
  }
}

class FakeMaintenanceRepository implements IMaintenanceRepository {
  private records: MaintenanceBlockRecord[] = [];
  async findByCourtAndDate(): Promise<MaintenanceBlockRecord[]> {
    return this.records;
  }
  async save(record: MaintenanceBlockRecord): Promise<void> {
    this.records.push(record);
  }
  async delete(id: string): Promise<void> {
    this.records = this.records.filter((r) => r.id !== id);
  }
}

describe('Booking Engine Use Cases', () => {
  let courtRepo: InMemoryCourtRepository;
  let venueRepo: InMemoryVenueRepository;
  let bookingRepo: InMemoryBookingRepository;
  let lockManager: FakeLockManager;
  let holdManager: FakeSlotHoldManager;
  let maintenanceRepo: FakeMaintenanceRepository;
  let createBookingUseCase: CreateBookingReservationUseCase;

  const fixedNow = new Date('2026-11-04T07:00:00Z');
  let idCounter = 1;
  const idGen = () => `booking-${idCounter++}`;

  beforeEach(async () => {
    courtRepo = new InMemoryCourtRepository();
    venueRepo = new InMemoryVenueRepository();
    bookingRepo = new InMemoryBookingRepository();
    lockManager = new FakeLockManager();
    holdManager = new FakeSlotHoldManager();
    maintenanceRepo = new FakeMaintenanceRepository();

    const venue = Venue.create(
      'v-1',
      'Gajah Berlian',
      'gajah-berlian',
      'Jl. Sport',
      Coordinates.create(-6.2, 106.8),
      OperationalHours.create(8, 22),
    );
    await venueRepo.save(venue);

    const court = Court.create('c-1', 'v-1', 'Lapangan 1', 1, 'Vinyl', 40000);
    await courtRepo.save(court);

    createBookingUseCase = new CreateBookingReservationUseCase(
      bookingRepo,
      courtRepo,
      venueRepo,
      lockManager,
      holdManager,
      maintenanceRepo,
      idGen,
    );
  });

  describe('CreateBookingReservationUseCase', () => {
    it('should create booking, set 15m hold, calculate price with service fee', async () => {
      const result = await createBookingUseCase.execute(
        {
          courtId: 'c-1',
          userId: 'u-1',
          date: '2026-11-04',
          startHour: 9,
          duration: 2,
        },
        fixedNow,
      );

      expect(result.bookingCode).toMatch(/^GB-20261104-[A-Z0-9]{4}$/);
      expect(result.status).toBe(BookingStatus.PENDING_PAYMENT);
      expect(result.hourlyRate).toBe(40000);
      expect(result.serviceFee).toBe(2000);
      expect(result.totalAmount).toBe(82000); // (40k * 2) + 2k

      // Verify slot is held
      const isHeld = await holdManager.isAnySlotHeld('c-1', '2026-11-04', 9, 2);
      expect(isHeld).toBe(true);
    });

    it('should fail when slot is already held in Redis', async () => {
      // Create first booking
      await createBookingUseCase.execute(
        {
          courtId: 'c-1',
          userId: 'u-1',
          date: '2026-11-04',
          startHour: 9,
          duration: 2,
        },
        fixedNow,
      );

      // Attempt second booking overlapping with first (09:00 - 11:00)
      await expect(
        createBookingUseCase.execute(
          {
            courtId: 'c-1',
            userId: 'u-2',
            date: '2026-11-04',
            startHour: 10,
            duration: 2,
          },
          fixedNow,
        ),
      ).rejects.toThrow(CourtSlotUnavailableException);
    });

    it('should fail when lock cannot be acquired (concurrency contention)', async () => {
      lockManager.shouldFailAcquisition = true;

      await expect(
        createBookingUseCase.execute(
          {
            courtId: 'c-1',
            userId: 'u-1',
            date: '2026-11-04',
            startHour: 9,
            duration: 2,
          },
          fixedNow,
        ),
      ).rejects.toThrow(CourtSlotUnavailableException);
    });
  });

  describe('CancelBookingUseCase', () => {
    it('should cancel booking and release Redis slot hold', async () => {
      const booking = await createBookingUseCase.execute(
        {
          courtId: 'c-1',
          userId: 'u-1',
          date: '2026-11-04',
          startHour: 9,
          duration: 2,
        },
        fixedNow,
      );

      const cancel = new CancelBookingUseCase(bookingRepo, holdManager);
      await cancel.execute(booking.bookingCode, 'u-1', 'Cancelled by customer', fixedNow);

      const updated = await bookingRepo.findByCode(booking.bookingCode);
      expect(updated?.status).toBe(BookingStatus.CANCELLED);

      // Verify hold was released
      const isHeld = await holdManager.isAnySlotHeld('c-1', '2026-11-04', 9, 2);
      expect(isHeld).toBe(false);
    });
  });

  describe('ExpireStaleBookingsUseCase', () => {
    it('should find expired pending bookings, mark expired, and release holds', async () => {
      await createBookingUseCase.execute(
        {
          courtId: 'c-1',
          userId: 'u-1',
          date: '2026-11-04',
          startHour: 9,
          duration: 2,
        },
        fixedNow,
      );

      const expireTime = new Date(fixedNow.getTime() + 16 * 60 * 1000); // 16 minutes later
      const expireUseCase = new ExpireStaleBookingsUseCase(bookingRepo, holdManager);

      const expiredCount = await expireUseCase.execute(expireTime);
      expect(expiredCount).toBe(1);

      // Verify hold was released
      const isHeld = await holdManager.isAnySlotHeld('c-1', '2026-11-04', 9, 2);
      expect(isHeld).toBe(false);
    });
  });
});
