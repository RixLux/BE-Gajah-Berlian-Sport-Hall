import { ValueObject } from '../../common/ValueObject';
import { InvalidBookingDurationException } from '../exceptions/BookingExceptions';

interface BookingDurationProps {
  hours: number;
}

export class BookingDuration extends ValueObject<BookingDurationProps> {
  public static readonly MIN_HOURS = 1;
  public static readonly MAX_HOURS = 4;

  private constructor(props: BookingDurationProps) {
    super(props);
  }

  public static create(hours: number): BookingDuration {
    if (!Number.isInteger(hours) || hours < BookingDuration.MIN_HOURS || hours > BookingDuration.MAX_HOURS) {
      throw new InvalidBookingDurationException(hours);
    }
    return new BookingDuration({ hours });
  }

  get hours(): number {
    return this.props.hours;
  }
}
