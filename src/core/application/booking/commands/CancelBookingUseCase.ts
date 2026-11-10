import { IBookingRepository } from '../../../domain/booking/ports/IBookingRepository';
import { ISlotHoldManager } from '../../ports/ISlotHoldManager';
import { DomainException } from '../../../domain/common/DomainException';

export class CancelBookingUseCase {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly slotHoldManager: ISlotHoldManager,
  ) {}

  async execute(bookingCode: string, userId: string, reason?: string, now: Date = new Date()): Promise<void> {
    const booking = await this.bookingRepository.findByCode(bookingCode);
    if (!booking) {
      throw new DomainException(`Booking with code "${bookingCode}" not found.`, 'BOOKING_NOT_FOUND');
    }

    if (booking.userId !== userId) {
      throw new DomainException('Unauthorized to cancel this booking.', 'UNAUTHORIZED');
    }

    booking.cancel(reason, now);
    await this.bookingRepository.save(booking);

    const year = booking.timeSlot.bookingDate.getUTCFullYear();
    const month = String(booking.timeSlot.bookingDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(booking.timeSlot.bookingDate.getUTCDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    // Release Redis hold immediately
    await this.slotHoldManager.releaseHold(
      booking.courtId,
      dateStr,
      booking.timeSlot.startHour,
      booking.timeSlot.duration.hours,
    );
  }
}
