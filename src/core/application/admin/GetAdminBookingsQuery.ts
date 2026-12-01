import { IBookingRepository } from '../../domain/booking/ports/IBookingRepository';
import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';
import { BookingResponseDto } from '../booking/dtos/BookingDtos';

export class GetAdminBookingsQuery {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly courtRepository: ICourtRepository,
  ) {}

  async execute(limit = 200, offset = 0): Promise<BookingResponseDto[]> {
    const bookings = await this.bookingRepository.findAll(limit, offset);
    const courts = await this.courtRepository.findAll();
    const courtMap = new Map(courts.map((c) => [c.id, c.name]));

    return bookings.map((b) => {
      const year = b.timeSlot.bookingDate.getUTCFullYear();
      const month = String(b.timeSlot.bookingDate.getUTCMonth() + 1).padStart(2, '0');
      const day = String(b.timeSlot.bookingDate.getUTCDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      return {
        id: b.id,
        bookingCode: b.bookingCode.value,
        userId: b.userId,
        courtId: b.courtId,
        courtName: courtMap.get(b.courtId),
        date: dateStr,
        startHour: b.timeSlot.startHour,
        duration: b.timeSlot.duration.hours,
        endHour: b.timeSlot.endHour,
        timeLabel: `${String(b.timeSlot.startHour).padStart(2, '0')}:00 - ${String(b.timeSlot.endHour).padStart(2, '0')}:00`,
        hourlyRate: b.price.hourlyRate,
        serviceFee: b.price.serviceFee,
        totalAmount: b.price.totalAmount,
        status: b.status,
        expiresAt: b.expiresAt.toISOString(),
        notes: b.notes,
        createdAt: b.createdAt.toISOString(),
      };
    });
  }
}
