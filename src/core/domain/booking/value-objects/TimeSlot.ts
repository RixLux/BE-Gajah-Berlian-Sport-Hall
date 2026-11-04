import { ValueObject } from '../../common/ValueObject';
import { BookingDuration } from './BookingDuration';
import { PastDateBookingException } from '../exceptions/BookingExceptions';

interface TimeSlotProps {
  bookingDate: Date;
  startHour: number;
  duration: BookingDuration;
  endHour: number;
  startDateTime: Date;
  endDateTime: Date;
}

export class TimeSlot extends ValueObject<TimeSlotProps> {
  private constructor(props: TimeSlotProps) {
    super(props);
  }

  public static create(
    dateStr: string, // YYYY-MM-DD
    startHour: number,
    durationHours: number,
    closingHour = 22,
    now: Date = new Date(),
  ): TimeSlot {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new Error(`Invalid date format: "${dateStr}". Expected YYYY-MM-DD`);
    }

    const duration = BookingDuration.create(durationHours);
    const endHour = startHour + duration.hours;

    if (!Number.isInteger(startHour) || startHour < 0 || startHour > 23) {
      throw new Error(`Invalid start hour: ${startHour}`);
    }

    if (endHour > closingHour) {
      throw new Error(`Booking cannot exceed closing hour (${closingHour}:00). Requested end: ${endHour}:00`);
    }

    // Construct UTC dates
    const [year, month, day] = dateStr.split('-').map(Number);
    const bookingDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));

    const startDateTime = new Date(Date.UTC(year, month - 1, day, startHour, 0, 0));
    const endDateTime = new Date(Date.UTC(year, month - 1, day, endHour, 0, 0));

    // Prevent bookings in the past
    if (startDateTime.getTime() < now.getTime()) {
      throw new PastDateBookingException(dateStr);
    }

    return new TimeSlot({
      bookingDate,
      startHour,
      duration,
      endHour,
      startDateTime,
      endDateTime,
    });
  }

  public static reconstruct(
    bookingDate: Date,
    startHour: number,
    durationHours: number,
    endHour: number,
    startDateTime: Date,
    endDateTime: Date,
  ): TimeSlot {
    return new TimeSlot({
      bookingDate,
      startHour,
      duration: BookingDuration.create(durationHours),
      endHour,
      startDateTime,
      endDateTime,
    });
  }

  get bookingDate(): Date {
    return this.props.bookingDate;
  }

  get startHour(): number {
    return this.props.startHour;
  }

  get duration(): BookingDuration {
    return this.props.duration;
  }

  get endHour(): number {
    return this.props.endHour;
  }

  get startDateTime(): Date {
    return this.props.startDateTime;
  }

  get endDateTime(): Date {
    return this.props.endDateTime;
  }

  public overlapsWith(other: TimeSlot): boolean {
    return this.props.startDateTime < other.props.endDateTime && this.props.endDateTime > other.props.startDateTime;
  }
}
