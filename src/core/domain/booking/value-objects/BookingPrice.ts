import { ValueObject } from '../../common/ValueObject';

interface BookingPriceProps {
  hourlyRate: number;
  durationHours: number;
  serviceFee: number;
  totalAmount: number;
}

export class BookingPrice extends ValueObject<BookingPriceProps> {
  public static readonly DEFAULT_SERVICE_FEE = 2000;

  private constructor(props: BookingPriceProps) {
    super(props);
  }

  public static calculate(
    hourlyRate: number,
    durationHours: number,
    serviceFee: number = BookingPrice.DEFAULT_SERVICE_FEE,
  ): BookingPrice {
    if (!Number.isInteger(hourlyRate) || hourlyRate <= 0) {
      throw new Error(`Hourly rate must be a positive integer, received: ${hourlyRate}`);
    }
    if (!Number.isInteger(durationHours) || durationHours <= 0) {
      throw new Error(`Duration must be a positive integer, received: ${durationHours}`);
    }
    if (!Number.isInteger(serviceFee) || serviceFee < 0) {
      throw new Error(`Service fee must be non-negative, received: ${serviceFee}`);
    }

    const subtotal = hourlyRate * durationHours;
    const totalAmount = subtotal + serviceFee;

    return new BookingPrice({
      hourlyRate,
      durationHours,
      serviceFee,
      totalAmount,
    });
  }

  get hourlyRate(): number {
    return this.props.hourlyRate;
  }

  get durationHours(): number {
    return this.props.durationHours;
  }

  get serviceFee(): number {
    return this.props.serviceFee;
  }

  get totalAmount(): number {
    return this.props.totalAmount;
  }
}
