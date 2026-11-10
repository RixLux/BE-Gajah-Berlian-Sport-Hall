import { BookingExpirationScheduler } from './booking-expiration.scheduler';
import { IBookingRepository } from '../../core/domain/booking/ports/IBookingRepository';
import { ISlotHoldManager } from '../../core/application/ports/ISlotHoldManager';
import { Booking } from '../../core/domain/booking/entities/Booking';
import { TimeSlot } from '../../core/domain/booking/value-objects/TimeSlot';
import { BookingPrice } from '../../core/domain/booking/value-objects/BookingPrice';
import { BookingStatus } from '../../core/domain/booking/entities/BookingStatus';

describe('BookingExpirationScheduler', () => {
  let scheduler: BookingExpirationScheduler;
  let mockBookingRepo: IBookingRepository;
  let mockHoldManager: ISlotHoldManager;

  const pastDate = new Date('2026-11-04T07:00:00Z');
  const slot = TimeSlot.create('2026-11-04', 9, 2, 22, pastDate);
  const price = BookingPrice.calculate(40000, 2);
  const expiredBooking = Booking.create('b-expired', 'u-1', 'c-1', slot, price, undefined, null, null, pastDate);

  beforeEach(() => {
    mockBookingRepo = {
      findById: jest.fn(),
      findByCode: jest.fn(),
      findByCourtAndDate: jest.fn(),
      findByUserId: jest.fn(),
      findExpiredPendingBookings: jest.fn().mockResolvedValue([expiredBooking]),
      findAll: jest.fn(),
      save: jest.fn().mockResolvedValue(undefined),
      count: jest.fn(),
    };

    mockHoldManager = {
      holdSlots: jest.fn(),
      releaseHold: jest.fn().mockResolvedValue(undefined),
      isAnySlotHeld: jest.fn(),
      getHeldHoursForCourtAndDate: jest.fn(),
    };

    scheduler = new BookingExpirationScheduler(mockBookingRepo, mockHoldManager);
  });

  it('should find expired bookings and release holds during cron execution', async () => {
    await scheduler.handleCron();

    expect(mockBookingRepo.findExpiredPendingBookings).toHaveBeenCalled();
    expect(mockBookingRepo.save).toHaveBeenCalled();
    expect(mockHoldManager.releaseHold).toHaveBeenCalledWith(
      'c-1',
      '2026-11-04',
      9,
      2,
    );
    expect(expiredBooking.status).toBe(BookingStatus.EXPIRED);
  });
});
