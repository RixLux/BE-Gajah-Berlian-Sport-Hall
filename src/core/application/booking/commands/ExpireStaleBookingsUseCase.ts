import { IBookingRepository } from '../../../domain/booking/ports/IBookingRepository';
import { ISlotHoldManager } from '../../ports/ISlotHoldManager';

export class ExpireStaleBookingsUseCase {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly slotHoldManager: ISlotHoldManager,
  ) {}

  async execute(now: Date = new Date()): Promise<number> {
    const expiredBookings = await this.bookingRepository.findExpiredPendingBookings(now);
    let expiredCount = 0;

    for (const booking of expiredBookings) {
      booking.markExpired(now);
      await this.bookingRepository.save(booking);

      const year = booking.timeSlot.bookingDate.getUTCFullYear();
      const month = String(booking.timeSlot.bookingDate.getUTCMonth() + 1).padStart(2, '0');
      const day = String(booking.timeSlot.bookingDate.getUTCDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      await this.slotHoldManager.releaseHold(
        booking.courtId,
        dateStr,
        booking.timeSlot.startHour,
        booking.timeSlot.duration.hours,
      );

      expiredCount++;
    }

    return expiredCount;
  }
}
