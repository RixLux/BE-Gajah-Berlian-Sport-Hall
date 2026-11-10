import { GetAdminDashboardStatsQuery } from './GetAdminDashboardStatsQuery';
import { CreateMaintenanceBlockUseCase } from './CreateMaintenanceBlockUseCase';
import { DeleteMaintenanceBlockUseCase } from './DeleteMaintenanceBlockUseCase';
import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';
import { IBookingRepository } from '../../domain/booking/ports/IBookingRepository';
import { IMaintenanceRepository, MaintenanceBlockRecord } from '../ports/IMaintenanceRepository';
import { Court } from '../../domain/court/entities/Court';
import { Booking } from '../../domain/booking/entities/Booking';
import { TimeSlot } from '../../domain/booking/value-objects/TimeSlot';
import { BookingPrice } from '../../domain/booking/value-objects/BookingPrice';

describe('Admin Use Cases', () => {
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
  mockBooking.confirmPayment(fixedNow);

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

  const records: MaintenanceBlockRecord[] = [];
  const mockMaintenanceRepo: IMaintenanceRepository = {
    findByCourtAndDate: jest.fn().mockResolvedValue(records),
    save: jest.fn().mockImplementation(async (r) => { records.push(r); }),
    delete: jest.fn().mockResolvedValue(undefined),
  };

  it('GetAdminDashboardStatsQuery should compute total and revenue', async () => {
    const query = new GetAdminDashboardStatsQuery(mockBookingRepo, mockCourtRepo);
    const stats = await query.execute();

    expect(stats.totalBookings).toBe(1);
    expect(stats.confirmedBookings).toBe(1);
    expect(stats.totalRevenue).toBe(82000);
    expect(stats.activeCourtsCount).toBe(1);
  });

  it('CreateMaintenanceBlockUseCase should create a maintenance block', async () => {
    const useCase = new CreateMaintenanceBlockUseCase(mockMaintenanceRepo, mockCourtRepo, () => 'm-1');
    const block = await useCase.execute({
      courtId: 'c-1',
      date: '2026-11-04',
      startHour: 18,
      endHour: 20,
      reason: 'Cleaning and line repaint',
    });

    expect(block.id).toBe('m-1');
    expect(block.startHour).toBe(18);
    expect(block.endHour).toBe(20);
    expect(block.reason).toBe('Cleaning and line repaint');
  });

  it('DeleteMaintenanceBlockUseCase should call delete', async () => {
    const useCase = new DeleteMaintenanceBlockUseCase(mockMaintenanceRepo);
    await useCase.execute('m-1');
    expect(mockMaintenanceRepo.delete).toHaveBeenCalledWith('m-1');
  });
});
