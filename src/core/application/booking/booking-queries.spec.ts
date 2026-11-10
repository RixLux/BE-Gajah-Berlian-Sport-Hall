import { GetCourtsQuery } from '../availability/GetCourtsQuery';
import { GetBookingByCodeQuery } from './queries/GetBookingByCodeQuery';
import { GetCustomerBookingsQuery } from './queries/GetCustomerBookingsQuery';
import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';
import { IBookingRepository } from '../../domain/booking/ports/IBookingRepository';
import { IPaymentRepository } from '../../domain/payment/ports/IPaymentRepository';
import { Court } from '../../domain/court/entities/Court';
import { Booking } from '../../domain/booking/entities/Booking';
import { TimeSlot } from '../../domain/booking/value-objects/TimeSlot';
import { BookingPrice } from '../../domain/booking/value-objects/BookingPrice';
import { Payment } from '../../domain/payment/entities/Payment';

describe('Booking & Court Queries', () => {
  const fixedNow = new Date('2026-11-04T07:00:00Z');

  const mockCourt = Court.create('c-1', 'v-1', 'Lapangan 1', 1, 'Vinyl', 40000);
  const mockCourtRepo: ICourtRepository = {
    findById: jest.fn().mockResolvedValue(mockCourt),
    findByVenueId: jest.fn().mockResolvedValue([mockCourt]),
    findAll: jest.fn().mockResolvedValue([mockCourt]),
    save: jest.fn(),
    delete: jest.fn(),
  };

  const timeSlot = TimeSlot.create('2026-11-04', 9, 2, 22, fixedNow);
  const price = BookingPrice.calculate(40000, 2);
  const mockBooking = Booking.create('b-1', 'u-1', 'c-1', timeSlot, price, undefined, null, null, fixedNow);

  const mockBookingRepo: IBookingRepository = {
    findById: jest.fn().mockResolvedValue(mockBooking),
    findByCode: jest.fn().mockResolvedValue(mockBooking),
    findByCourtAndDate: jest.fn().mockResolvedValue([mockBooking]),
    findByUserId: jest.fn().mockResolvedValue([mockBooking]),
    findExpiredPendingBookings: jest.fn().mockResolvedValue([]),
    findAll: jest.fn().mockResolvedValue([mockBooking]),
    save: jest.fn(),
    count: jest.fn().mockResolvedValue(1),
  };

  const mockPayment = Payment.create('p-1', 'b-1', 82000, undefined, undefined, fixedNow);
  const mockPaymentRepo: IPaymentRepository = {
    findById: jest.fn().mockResolvedValue(mockPayment),
    findByBookingId: jest.fn().mockResolvedValue(mockPayment),
    findByPaymentCode: jest.fn().mockResolvedValue(mockPayment),
    findByMidtransTransactionId: jest.fn().mockResolvedValue(mockPayment),
    save: jest.fn(),
  };

  it('GetCourtsQuery should return formatted list of courts', async () => {
    const query = new GetCourtsQuery(mockCourtRepo);
    const courts = await query.execute('v-1');

    expect(courts.length).toBe(1);
    expect(courts[0].name).toBe('Lapangan 1');
    expect(courts[0].baseHourlyRate).toBe(40000);
  });

  it('GetBookingByCodeQuery should return booking details and payment state', async () => {
    const query = new GetBookingByCodeQuery(mockBookingRepo, mockCourtRepo, mockPaymentRepo);
    const detail = await query.execute(mockBooking.bookingCode.value);

    expect(detail.bookingCode).toBe(mockBooking.bookingCode.value);
    expect(detail.courtName).toBe('Lapangan 1');
    expect(detail.totalAmount).toBe(82000);
    expect(detail.payment?.paymentCode).toBe(mockPayment.paymentCode.value);
  });

  it('GetCustomerBookingsQuery should return customer booking history', async () => {
    const query = new GetCustomerBookingsQuery(mockBookingRepo, mockCourtRepo);
    const history = await query.execute('u-1');

    expect(history.length).toBe(1);
    expect(history[0].courtName).toBe('Lapangan 1');
    expect(history[0].bookingCode).toBe(mockBooking.bookingCode.value);
  });
});
