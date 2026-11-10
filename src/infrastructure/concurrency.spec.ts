import { ICourtRepository } from '../core/domain/court/ports/ICourtRepository';
import { IVenueRepository } from '../core/domain/court/ports/IVenueRepository';
import { IBookingRepository } from '../core/domain/booking/ports/IBookingRepository';
import { ILockManager } from '../core/application/ports/ILockManager';
import { ISlotHoldManager } from '../core/application/ports/ISlotHoldManager';
import { IMaintenanceRepository } from '../core/application/ports/IMaintenanceRepository';
import { Venue } from '../core/domain/court/entities/Venue';
import { Court } from '../core/domain/court/entities/Court';
import { Booking } from '../core/domain/booking/entities/Booking';
import { Coordinates } from '../core/domain/court/value-objects/Coordinates';
import { OperationalHours } from '../core/domain/court/value-objects/OperationalHours';
import { CreateBookingReservationUseCase } from '../core/application/booking/commands/CreateBookingReservationUseCase';
import { CourtSlotUnavailableException } from '../core/domain/booking/exceptions/BookingExceptions';

// In-Memory test doubles with realistic lock simulation
class ConcurrentLockManager implements ILockManager {
  private activeLocks: Set<string> = new Set();

  async acquireLock(key: string): Promise<string | null> {
    if (this.activeLocks.has(key)) {
      return null; // Mutex already held by another concurrent request
    }
    this.activeLocks.add(key);
    return `token_${key}`;
  }

  async releaseLock(key: string): Promise<boolean> {
    this.activeLocks.delete(key);
    return true;
  }
}

class ConcurrentHoldManager implements ISlotHoldManager {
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

  async getHeldHoursForCourtAndDate(): Promise<number[]> {
    return [];
  }
}

class ConcurrentBookingRepository implements IBookingRepository {
  private bookings: Booking[] = [];

  async findById(id: string): Promise<Booking | null> {
    return this.bookings.find((b) => b.id === id) || null;
  }
  async findByCode(code: string): Promise<Booking | null> {
    return this.bookings.find((b) => b.bookingCode.value === code) || null;
  }
  async findByCourtAndDate(courtId: string, date: Date): Promise<Booking[]> {
    return this.bookings.filter(
      (b) => b.courtId === courtId && b.timeSlot.bookingDate.toDateString() === date.toDateString(),
    );
  }
  async findByUserId(): Promise<Booking[]> {
    return [];
  }
  async findExpiredPendingBookings(): Promise<Booking[]> {
    return [];
  }
  async findAll(): Promise<Booking[]> {
    return this.bookings;
  }
  async save(booking: Booking): Promise<void> {
    this.bookings.push(booking);
  }
  async count(): Promise<number> {
    return this.bookings.length;
  }
}

describe('Concurrency & Double-Booking Stress Test', () => {
  let courtRepo: ICourtRepository;
  let venueRepo: IVenueRepository;
  let bookingRepo: ConcurrentBookingRepository;
  let lockManager: ConcurrentLockManager;
  let holdManager: ConcurrentHoldManager;
  let maintenanceRepo: IMaintenanceRepository;
  let useCase: CreateBookingReservationUseCase;

  const fixedNow = new Date('2026-11-04T07:00:00Z');
  let idCounter = 1;

  beforeEach(async () => {
    bookingRepo = new ConcurrentBookingRepository();
    lockManager = new ConcurrentLockManager();
    holdManager = new ConcurrentHoldManager();

    const venue = Venue.create(
      'v-1',
      'Gajah Berlian',
      'gajah-berlian',
      'Jl. Sport',
      Coordinates.create(-6.2, 106.8),
      OperationalHours.create(8, 22),
    );
    venueRepo = {
      findById: jest.fn().mockResolvedValue(venue),
      findBySlug: jest.fn().mockResolvedValue(venue),
      findAllActive: jest.fn().mockResolvedValue([venue]),
      save: jest.fn(),
    };

    const court = Court.create('c-1', 'v-1', 'Lapangan 1', 1, 'Vinyl', 40000);
    courtRepo = {
      findById: jest.fn().mockResolvedValue(court),
      findByVenueId: jest.fn().mockResolvedValue([court]),
      findAll: jest.fn().mockResolvedValue([court]),
      save: jest.fn(),
      delete: jest.fn(),
    };

    maintenanceRepo = {
      findByCourtAndDate: jest.fn().mockResolvedValue([]),
      save: jest.fn(),
      delete: jest.fn(),
    };

    useCase = new CreateBookingReservationUseCase(
      bookingRepo,
      courtRepo,
      venueRepo,
      lockManager,
      holdManager,
      maintenanceRepo,
      () => `booking-${idCounter++}`,
    );
  });

  it('should guarantee zero double-booking under 10 concurrent requests for the exact same slot', async () => {
    const concurrentRequestsCount = 10;
    const requests = Array.from({ length: concurrentRequestsCount }, (_, i) => ({
      courtId: 'c-1',
      userId: `user-${i + 1}`,
      date: '2026-11-04',
      startHour: 10,
      duration: 2,
    }));

    // Dispatch all 10 simultaneously
    const results = await Promise.allSettled(
      requests.map((req) => useCase.execute(req, fixedNow)),
    );

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    // Exactly 1 booking MUST succeed
    expect(fulfilled.length).toBe(1);

    // Exactly 9 bookings MUST be rejected with CourtSlotUnavailableException
    expect(rejected.length).toBe(9);
    for (const r of rejected) {
      if (r.status === 'rejected') {
        expect(r.reason).toBeInstanceOf(CourtSlotUnavailableException);
      }
    }

    // Verify database only has 1 record
    const allBookings = await bookingRepo.findAll();
    expect(allBookings.length).toBe(1);
    expect(allBookings[0].timeSlot.startHour).toBe(10);
    expect(allBookings[0].timeSlot.duration.hours).toBe(2);
  });
});
