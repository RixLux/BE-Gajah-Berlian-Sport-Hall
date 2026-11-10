import { IBookingRepository } from '../../../domain/booking/ports/IBookingRepository';
import { ICourtRepository } from '../../../domain/court/ports/ICourtRepository';
import { IVenueRepository } from '../../../domain/court/ports/IVenueRepository';
import { ILockManager } from '../../ports/ILockManager';
import { ISlotHoldManager } from '../../ports/ISlotHoldManager';
import { IMaintenanceRepository } from '../../ports/IMaintenanceRepository';
import { TimeSlot } from '../../../domain/booking/value-objects/TimeSlot';
import { BookingPrice } from '../../../domain/booking/value-objects/BookingPrice';
import { Booking } from '../../../domain/booking/entities/Booking';
import { BookingStatus } from '../../../domain/booking/entities/BookingStatus';
import {
  CourtSlotUnavailableException,
} from '../../../domain/booking/exceptions/BookingExceptions';
import { CreateBookingCommand, BookingResponseDto } from '../dtos/BookingDtos';
import { DomainException } from '../../../domain/common/DomainException';

export class CreateBookingReservationUseCase {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly courtRepository: ICourtRepository,
    private readonly venueRepository: IVenueRepository,
    private readonly lockManager: ILockManager,
    private readonly slotHoldManager: ISlotHoldManager,
    private readonly maintenanceRepository: IMaintenanceRepository,
    private readonly idGenerator: () => string,
  ) {}

  async execute(command: CreateBookingCommand, now: Date = new Date()): Promise<BookingResponseDto> {
    const court = await this.courtRepository.findById(command.courtId);
    if (!court || !court.isActive) {
      throw new DomainException(`Court "${command.courtId}" does not exist or is inactive.`, 'COURT_NOT_FOUND');
    }

    const venue = await this.venueRepository.findById(court.venueId);
    if (!venue) {
      throw new DomainException(`Venue for court "${command.courtId}" not found.`, 'VENUE_NOT_FOUND');
    }

    // Validate timeslot within operating hours and future date
    const timeSlot = TimeSlot.create(
      command.date,
      command.startHour,
      command.duration,
      venue.operationalHours.closingHour,
      now,
    );

    if (command.startHour < venue.operationalHours.openingHour) {
      throw new DomainException(
        `Start hour (${command.startHour}:00) is before opening hour (${venue.operationalHours.openingHour}:00).`,
        'BEFORE_OPENING_HOURS',
      );
    }

    // 1. Acquire Redis Distributed Lock for the slot
    const lockKey = `lock:court:${court.id}:${command.date}:${command.startHour}`;
    const lockToken = await this.lockManager.acquireLock(lockKey, 10000); // 10s TTL
    if (!lockToken) {
      throw new CourtSlotUnavailableException(
        'The slot is currently being reserved by another customer. Please retry in a few moments.',
      );
    }

    try {
      // 2. Check if held in Redis
      const isHeld = await this.slotHoldManager.isAnySlotHeld(
        court.id,
        command.date,
        command.startHour,
        command.duration,
      );
      if (isHeld) {
        throw new CourtSlotUnavailableException('The requested court slot is temporarily held by another pending reservation.');
      }

      // 3. Check maintenance blocks
      const maintenance = await this.maintenanceRepository.findByCourtAndDate(
        court.id,
        timeSlot.bookingDate,
      );
      const isBlockedByMaintenance = maintenance.some(
        (m) => Math.max(command.startHour, m.startHour) < Math.min(timeSlot.endHour, m.endHour),
      );
      if (isBlockedByMaintenance) {
        throw new CourtSlotUnavailableException('Court slot is unavailable due to scheduled maintenance.');
      }

      // 4. Check active database bookings for overlap
      const existingBookings = await this.bookingRepository.findByCourtAndDate(
        court.id,
        timeSlot.bookingDate,
      );
      const hasConflict = existingBookings.some((b) => {
        if (b.status === BookingStatus.CONFIRMED) {
          return b.timeSlot.overlapsWith(timeSlot);
        }
        if (b.status === BookingStatus.PENDING_PAYMENT && !b.isExpired(now)) {
          return b.timeSlot.overlapsWith(timeSlot);
        }
        return false;
      });

      if (hasConflict) {
        throw new CourtSlotUnavailableException('The requested court slot is already booked.');
      }

      // 5. Compute server-authoritative price: (rate * duration) + 2000
      const price = BookingPrice.calculate(court.baseHourlyRate, command.duration);
      const bookingId = this.idGenerator();

      const booking = Booking.create(
        bookingId,
        command.userId,
        court.id,
        timeSlot,
        price,
        undefined,
        command.idempotencyKey,
        command.notes,
        now,
      );

      // 6. Persist booking
      await this.bookingRepository.save(booking);

      // 7. Establish 15-minute slot hold in Redis
      await this.slotHoldManager.holdSlots(
        court.id,
        command.date,
        command.startHour,
        command.duration,
        booking.id,
        Booking.HOLD_TTL_MINUTES * 60,
      );

      return {
        id: booking.id,
        bookingCode: booking.bookingCode.value,
        userId: booking.userId,
        courtId: court.id,
        courtName: court.name,
        date: command.date,
        startHour: timeSlot.startHour,
        duration: timeSlot.duration.hours,
        endHour: timeSlot.endHour,
        timeLabel: `${String(timeSlot.startHour).padStart(2, '0')}:00 - ${String(timeSlot.endHour).padStart(2, '0')}:00`,
        hourlyRate: price.hourlyRate,
        serviceFee: price.serviceFee,
        totalAmount: price.totalAmount,
        status: booking.status,
        expiresAt: booking.expiresAt.toISOString(),
        notes: booking.notes,
        createdAt: booking.createdAt.toISOString(),
      };
    } finally {
      // Always release distributed lock
      await this.lockManager.releaseLock(lockKey, lockToken);
    }
  }
}
