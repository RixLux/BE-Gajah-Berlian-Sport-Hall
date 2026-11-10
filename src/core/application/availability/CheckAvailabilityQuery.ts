import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';
import { IVenueRepository } from '../../domain/court/ports/IVenueRepository';
import { IBookingRepository } from '../../domain/booking/ports/IBookingRepository';
import { ISlotHoldManager } from '../ports/ISlotHoldManager';
import { IMaintenanceRepository } from '../ports/IMaintenanceRepository';
import { BookingDuration } from '../../domain/booking/value-objects/BookingDuration';
import { BookingStatus } from '../../domain/booking/entities/BookingStatus';
import {
  CheckAvailabilityRequestDto,
  CourtAvailabilityResponseDto,
  TimeSlotAvailabilityDto,
  SlotUnavailableReason,
} from './dtos/AvailabilityDtos';
import { DomainException } from '../../domain/common/DomainException';

export class CheckAvailabilityQuery {
  constructor(
    private readonly courtRepository: ICourtRepository,
    private readonly venueRepository: IVenueRepository,
    private readonly bookingRepository: IBookingRepository,
    private readonly slotHoldManager: ISlotHoldManager,
    private readonly maintenanceRepository: IMaintenanceRepository,
  ) {}

  async execute(
    request: CheckAvailabilityRequestDto,
    now: Date = new Date(),
  ): Promise<CourtAvailabilityResponseDto> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(request.date)) {
      throw new DomainException(`Invalid date format "${request.date}". Expected YYYY-MM-DD.`, 'INVALID_DATE');
    }

    const duration = BookingDuration.create(request.duration);
    const court = await this.courtRepository.findById(request.courtId);
    if (!court || !court.isActive) {
      throw new DomainException(`Court with ID "${request.courtId}" not found or inactive.`, 'COURT_NOT_FOUND');
    }

    const venue = await this.venueRepository.findById(court.venueId);
    if (!venue) {
      throw new DomainException(`Venue not found for court "${request.courtId}".`, 'VENUE_NOT_FOUND');
    }

    const [year, month, day] = request.date.split('-').map(Number);
    const targetDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));

    // 1. Fetch active bookings for this court and date
    const bookings = await this.bookingRepository.findByCourtAndDate(court.id, targetDate);
    const activeBookings = bookings.filter((b) =>
      b.status === BookingStatus.CONFIRMED ||
      (b.status === BookingStatus.PENDING_PAYMENT && !b.isExpired(now)),
    );

    // 2. Fetch maintenance blocks
    const maintenance = await this.maintenanceRepository.findByCourtAndDate(court.id, targetDate);

    // 3. Fetch held hours in Redis
    const heldHours = await this.slotHoldManager.getHeldHoursForCourtAndDate(court.id, request.date);

    const openingHour = venue.operationalHours.openingHour;
    const closingHour = venue.operationalHours.closingHour;

    const slots: TimeSlotAvailabilityDto[] = [];

    for (let hour = openingHour; hour < closingHour; hour++) {
      const endHour = hour + duration.hours;
      const startDateTime = new Date(Date.UTC(year, month - 1, day, hour, 0, 0));

      let isAvailable = true;
      let reason: SlotUnavailableReason | null = null;

      if (endHour > closingHour) {
        isAvailable = false;
        reason = 'EXCEEDS_CLOSING';
      } else if (startDateTime.getTime() <= now.getTime()) {
        isAvailable = false;
        reason = 'PAST_TIME';
      } else {
        // Check if any hour in this duration is blocked by maintenance
        const isMaintenance = maintenance.some(
          (m) => Math.max(hour, m.startHour) < Math.min(endHour, m.endHour),
        );
        if (isMaintenance) {
          isAvailable = false;
          reason = 'MAINTENANCE';
        } else {
          // Check if any hour is blocked by an active booking
          const isOccupied = activeBookings.some((b) => {
            const bStart = b.timeSlot.startHour;
            const bEnd = b.timeSlot.endHour;
            return Math.max(hour, bStart) < Math.min(endHour, bEnd);
          });

          if (isOccupied) {
            isAvailable = false;
            reason = 'OCCUPIED';
          } else {
            // Check if held in Redis
            const isHeld = Array.from({ length: duration.hours }, (_, i) => hour + i).some((h) =>
              heldHours.includes(h),
            );
            if (isHeld) {
              isAvailable = false;
              reason = 'HELD_PENDING';
            }
          }
        }
      }

      const formatHour = (h: number) => String(h).padStart(2, '0') + ':00';

      slots.push({
        startHour: hour,
        endHour,
        timeLabel: `${formatHour(hour)} - ${formatHour(endHour)}`,
        isAvailable,
        price: court.baseHourlyRate * duration.hours,
        reason,
      });
    }

    return {
      courtId: court.id,
      courtName: court.name,
      date: request.date,
      duration: duration.hours,
      hourlyRate: court.baseHourlyRate,
      slots,
    };
  }
}
