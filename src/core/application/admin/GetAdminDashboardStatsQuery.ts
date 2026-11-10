import { IBookingRepository } from '../../domain/booking/ports/IBookingRepository';
import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';
import { BookingStatus } from '../../domain/booking/entities/BookingStatus';

export interface AdminDashboardStatsDto {
  totalBookings: number;
  confirmedBookings: number;
  pendingBookings: number;
  totalRevenue: number;
  activeCourtsCount: number;
}

export class GetAdminDashboardStatsQuery {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly courtRepository: ICourtRepository,
  ) {}

  async execute(): Promise<AdminDashboardStatsDto> {
    const allBookings = await this.bookingRepository.findAll();
    const courts = await this.courtRepository.findAll();

    let confirmedCount = 0;
    let pendingCount = 0;
    let totalRevenue = 0;

    for (const b of allBookings) {
      if (b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.COMPLETED) {
        confirmedCount++;
        totalRevenue += b.price.totalAmount;
      } else if (b.status === BookingStatus.PENDING_PAYMENT) {
        pendingCount++;
      }
    }

    return {
      totalBookings: allBookings.length,
      confirmedBookings: confirmedCount,
      pendingBookings: pendingCount,
      totalRevenue,
      activeCourtsCount: courts.filter((c) => c.isActive).length,
    };
  }
}
