import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';
import { IVenueRepository } from '../../domain/court/ports/IVenueRepository';
import { IBookingRepository } from '../../domain/booking/ports/IBookingRepository';
import { ISlotHoldManager } from '../ports/ISlotHoldManager';
import { IMaintenanceRepository, MaintenanceBlockRecord } from '../ports/IMaintenanceRepository';
import { Venue } from '../../domain/court/entities/Venue';
import { Court } from '../../domain/court/entities/Court';
import { Booking } from '../../domain/booking/entities/Booking';
import { TimeSlot } from '../../domain/booking/value-objects/TimeSlot';
import { BookingPrice } from '../../domain/booking/value-objects/BookingPrice';
import { Coordinates } from '../../domain/court/value-objects/Coordinates';
import { OperationalHours } from '../../domain/court/value-objects/OperationalHours';
import { CheckAvailabilityQuery } from './CheckAvailabilityQuery';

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
      const matchCourt = b.courtId === courtId;
      const matchDate = b.timeSlot.bookingDate.toDateString() === date.toDateString();
      return matchCourt && matchDate;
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

class FakeSlotHoldManager implements ISlotHoldManager {
  private holds: Map<string, string> = new Map();

  async holdSlots(
    courtId: string,
    date: string,
    startHour: number,
    duration: number,
    bookingId: string,
    ttlSeconds?: number,
  ): Promise<boolean> {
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
  async findByCourtAndDate(courtId: string, date: Date): Promise<MaintenanceBlockRecord[]> {
    return this.records.filter(
      (r) => r.courtId === courtId && r.date.toDateString() === date.toDateString(),
    );
  }
  async save(record: MaintenanceBlockRecord): Promise<void> {
    this.records.push(record);
  }
  async delete(id: string): Promise<void> {
    this.records = this.records.filter((r) => r.id !== id);
  }
}

describe('Availability Query', () => {
  let courtRepo: InMemoryCourtRepository;
  let venueRepo: InMemoryVenueRepository;
  let bookingRepo: InMemoryBookingRepository;
  let holdManager: FakeSlotHoldManager;
  let maintenanceRepo: FakeMaintenanceRepository;
  let query: CheckAvailabilityQuery;

  const fixedNow = new Date('2026-11-04T07:00:00Z');

  beforeEach(async () => {
    courtRepo = new InMemoryCourtRepository();
    venueRepo = new InMemoryVenueRepository();
    bookingRepo = new InMemoryBookingRepository();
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

    query = new CheckAvailabilityQuery(
      courtRepo,
      venueRepo,
      bookingRepo,
      holdManager,
      maintenanceRepo,
    );
  });

  it('should return availability for 1-hour duration from 8 to 22', async () => {
    const result = await query.execute(
      { courtId: 'c-1', date: '2026-11-04', duration: 1 },
      fixedNow,
    );

    expect(result.courtId).toBe('c-1');
    expect(result.duration).toBe(1);
    expect(result.hourlyRate).toBe(40000);
    expect(result.slots.length).toBe(14); // 8:00 to 22:00 -> 14 slots

    // Slot 8:00 should be available
    const slot8 = result.slots.find((s) => s.startHour === 8);
    expect(slot8?.isAvailable).toBe(true);
    expect(slot8?.price).toBe(40000);
  });

  it('should flag slot as OCCUPIED if confirmed booking overlaps', async () => {
    const timeSlot = TimeSlot.create('2026-11-04', 9, 2, 22, fixedNow); // 09:00 - 11:00
    const price = BookingPrice.calculate(40000, 2);
    const booking = Booking.create('b-1', 'u-1', 'c-1', timeSlot, price, undefined, null, null, fixedNow);
    booking.confirmPayment(fixedNow);
    await bookingRepo.save(booking);

    const result = await query.execute(
      { courtId: 'c-1', date: '2026-11-04', duration: 1 },
      fixedNow,
    );

    const slot9 = result.slots.find((s) => s.startHour === 9);
    const slot10 = result.slots.find((s) => s.startHour === 10);
    const slot11 = result.slots.find((s) => s.startHour === 11);

    expect(slot9?.isAvailable).toBe(false);
    expect(slot9?.reason).toBe('OCCUPIED');
    expect(slot10?.isAvailable).toBe(false);
    expect(slot10?.reason).toBe('OCCUPIED');
    expect(slot11?.isAvailable).toBe(true);
  });

  it('should flag slot as HELD_PENDING when held in Redis', async () => {
    await holdManager.holdSlots('c-1', '2026-11-04', 14, 2, 'b-temp', 900); // 14:00 - 16:00

    const result = await query.execute(
      { courtId: 'c-1', date: '2026-11-04', duration: 1 },
      fixedNow,
    );

    const slot14 = result.slots.find((s) => s.startHour === 14);
    expect(slot14?.isAvailable).toBe(false);
    expect(slot14?.reason).toBe('HELD_PENDING');
  });

  it('should flag slot as MAINTENANCE when blocked by maintenance', async () => {
    const [year, month, day] = '2026-11-04'.split('-').map(Number);
    await maintenanceRepo.save({
      id: 'm-1',
      courtId: 'c-1',
      date: new Date(Date.UTC(year, month - 1, day)),
      startHour: 18,
      endHour: 20,
      reason: 'Cleaning',
      createdAt: new Date(),
    });

    const result = await query.execute(
      { courtId: 'c-1', date: '2026-11-04', duration: 1 },
      fixedNow,
    );

    const slot18 = result.slots.find((s) => s.startHour === 18);
    expect(slot18?.isAvailable).toBe(false);
    expect(slot18?.reason).toBe('MAINTENANCE');
  });
});
