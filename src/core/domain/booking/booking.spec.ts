import { BookingDuration } from './value-objects/BookingDuration';
import { BookingCode } from './value-objects/BookingCode';
import { BookingPrice } from './value-objects/BookingPrice';
import { TimeSlot } from './value-objects/TimeSlot';
import { Booking } from './entities/Booking';
import { BookingStatus } from './entities/BookingStatus';
import {
  BookingAlreadyConfirmedException,
  BookingExpiredException,
  InvalidBookingDurationException,
  InvalidBookingStatusTransitionException,
  PastDateBookingException,
} from './exceptions/BookingExceptions';

describe('Booking Domain', () => {
  describe('BookingDuration Value Object', () => {
    it('should create valid durations (1 to 4 hours)', () => {
      expect(BookingDuration.create(1).hours).toBe(1);
      expect(BookingDuration.create(2).hours).toBe(2);
      expect(BookingDuration.create(3).hours).toBe(3);
      expect(BookingDuration.create(4).hours).toBe(4);
    });

    it('should reject durations less than 1 or greater than 4', () => {
      expect(() => BookingDuration.create(0)).toThrow(InvalidBookingDurationException);
      expect(() => BookingDuration.create(5)).toThrow(InvalidBookingDurationException);
      expect(() => BookingDuration.create(-1)).toThrow(InvalidBookingDurationException);
    });
  });

  describe('BookingPrice Value Object', () => {
    it('should calculate total with default service fee of Rp2.000', () => {
      // 1 hour at Rp40.000 -> Rp42.000
      const price1 = BookingPrice.calculate(40000, 1);
      expect(price1.totalAmount).toBe(42000);

      // 2 hours at Rp40.000 -> Rp82.000
      const price2 = BookingPrice.calculate(40000, 2);
      expect(price2.totalAmount).toBe(82000);

      // 3 hours at Rp40.000 -> Rp122.000
      const price3 = BookingPrice.calculate(40000, 3);
      expect(price3.totalAmount).toBe(122000);

      // 4 hours at Rp40.000 -> Rp162.000
      const price4 = BookingPrice.calculate(40000, 4);
      expect(price4.totalAmount).toBe(162000);
    });
  });

  describe('TimeSlot Value Object', () => {
    const fixedNow = new Date('2026-11-04T07:00:00Z');

    it('should create valid future timeslot within operating hours', () => {
      const slot = TimeSlot.create('2026-11-04', 9, 2, 22, fixedNow);

      expect(slot.startHour).toBe(9);
      expect(slot.duration.hours).toBe(2);
      expect(slot.endHour).toBe(11);
      expect(slot.startDateTime.toISOString()).toBe('2026-11-04T09:00:00.000Z');
      expect(slot.endDateTime.toISOString()).toBe('2026-11-04T11:00:00.000Z');
    });

    it('should reject booking past closing hour (22:00)', () => {
      expect(() => TimeSlot.create('2026-11-04', 21, 2, 22, fixedNow)).toThrow(
        'Booking cannot exceed closing hour (22:00)',
      );
    });

    it('should reject booking in the past', () => {
      const pastNow = new Date('2026-11-04T12:00:00Z');
      expect(() => TimeSlot.create('2026-11-04', 9, 2, 22, pastNow)).toThrow(PastDateBookingException);
    });

    it('should detect overlapping time slots on the same court', () => {
      const slot1 = TimeSlot.create('2026-11-04', 9, 2, 22, fixedNow); // 09:00 - 11:00
      const slot2 = TimeSlot.create('2026-11-04', 10, 2, 22, fixedNow); // 10:00 - 12:00 (overlaps)
      const slot3 = TimeSlot.create('2026-11-04', 11, 2, 22, fixedNow); // 11:00 - 13:00 (adjacent, no overlap)

      expect(slot1.overlapsWith(slot2)).toBe(true);
      expect(slot1.overlapsWith(slot3)).toBe(false);
    });
  });

  describe('Booking Aggregate Root Entity', () => {
    const fixedNow = new Date('2026-11-04T07:00:00Z');

    function createTestBooking(now = fixedNow): Booking {
      const timeSlot = TimeSlot.create('2026-11-04', 9, 2, 22, now);
      const price = BookingPrice.calculate(40000, 2);
      return Booking.create('b-1', 'u-1', 'c-1', timeSlot, price, undefined, 'idemp-key', 'Test notes', now);
    }

    it('should create booking in PENDING_PAYMENT status with 15-minute expiry', () => {
      const booking = createTestBooking();

      expect(booking.status).toBe(BookingStatus.PENDING_PAYMENT);
      expect(booking.bookingCode.value).toMatch(/^GB-20261104-[A-Z0-9]{4}$/);
      expect(booking.expiresAt.getTime()).toBe(fixedNow.getTime() + 15 * 60 * 1000);
      expect(booking.canBePaid(fixedNow)).toBe(true);
    });

    it('should confirm payment within payment window', () => {
      const booking = createTestBooking();
      const payTime = new Date(fixedNow.getTime() + 5 * 60 * 1000); // 5 mins later

      booking.confirmPayment(payTime);
      expect(booking.status).toBe(BookingStatus.CONFIRMED);
    });

    it('should reject confirming an expired booking', () => {
      const booking = createTestBooking();
      const expiredTime = new Date(fixedNow.getTime() + 16 * 60 * 1000); // 16 mins later

      expect(() => booking.confirmPayment(expiredTime)).toThrow(BookingExpiredException);
      expect(booking.status).toBe(BookingStatus.EXPIRED);
    });

    it('should reject double confirming', () => {
      const booking = createTestBooking();
      booking.confirmPayment(fixedNow);

      expect(() => booking.confirmPayment(fixedNow)).toThrow(BookingAlreadyConfirmedException);
    });

    it('should cancel pending booking', () => {
      const booking = createTestBooking();
      booking.cancel('Changed mind');

      expect(booking.status).toBe(BookingStatus.CANCELLED);
      expect(booking.notes).toContain('Cancel reason: Changed mind');
    });

    it('should complete confirmed booking', () => {
      const booking = createTestBooking();
      booking.confirmPayment(fixedNow);
      booking.complete(new Date(fixedNow.getTime() + 3 * 3600 * 1000));

      expect(booking.status).toBe(BookingStatus.COMPLETED);
    });

    it('should throw when completing an unconfirmed booking', () => {
      const booking = createTestBooking();
      expect(() => booking.complete()).toThrow(InvalidBookingStatusTransitionException);
    });
  });
});
