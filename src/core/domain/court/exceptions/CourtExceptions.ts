import { DomainException } from '../../common/DomainException';

export class InvalidOperatingHoursException extends DomainException {
  constructor(message: string) {
    super(message, 'INVALID_OPERATING_HOURS');
  }
}

export class InvalidHourlyRateException extends DomainException {
  constructor(rate: number) {
    super(`Hourly rate must be a positive integer, received: ${rate}`, 'INVALID_HOURLY_RATE');
  }
}

export class InvalidCoordinatesException extends DomainException {
  constructor(message: string) {
    super(message, 'INVALID_COORDINATES');
  }
}
