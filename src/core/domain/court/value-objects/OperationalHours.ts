import { ValueObject } from '../../common/ValueObject';
import { InvalidOperatingHoursException } from '../exceptions/CourtExceptions';

interface OperationalHoursProps {
  openingHour: number;
  closingHour: number;
}

export class OperationalHours extends ValueObject<OperationalHoursProps> {
  private constructor(props: OperationalHoursProps) {
    super(props);
  }

  public static create(openingHour: number, closingHour: number): OperationalHours {
    if (!Number.isInteger(openingHour) || !Number.isInteger(closingHour)) {
      throw new InvalidOperatingHoursException('Opening and closing hours must be whole numbers.');
    }

    if (openingHour < 0 || openingHour > 23) {
      throw new InvalidOperatingHoursException(`Opening hour must be between 0 and 23. Received: ${openingHour}`);
    }

    if (closingHour < 1 || closingHour > 24) {
      throw new InvalidOperatingHoursException(`Closing hour must be between 1 and 24. Received: ${closingHour}`);
    }

    if (openingHour >= closingHour) {
      throw new InvalidOperatingHoursException(
        `Opening hour (${openingHour}) must be strictly earlier than closing hour (${closingHour}).`,
      );
    }

    return new OperationalHours({ openingHour, closingHour });
  }

  get openingHour(): number {
    return this.props.openingHour;
  }

  get closingHour(): number {
    return this.props.closingHour;
  }

  public isWithinHours(startHour: number, duration: number): boolean {
    const endHour = startHour + duration;
    return startHour >= this.props.openingHour && endHour <= this.props.closingHour;
  }
}
