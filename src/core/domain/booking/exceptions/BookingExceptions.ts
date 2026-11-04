import { DomainException } from '../../common/DomainException';

export class InvalidBookingDurationException extends DomainException {
  constructor(duration: number) {
    super(`Booking duration must be between 1 and 4 hours. Received: ${duration}`, 'INVALID_BOOKING_DURATION');
  }
}

export class PastDateBookingException extends DomainException {
  constructor(date: string) {
    super(`Booking date cannot be in the past: ${date}`, 'PAST_DATE_BOOKING');
  }
}

export class CourtSlotUnavailableException extends DomainException {
  constructor(message = 'The requested court slot is not available.') {
    super(message, 'SLOT_UNAVAILABLE');
  }
}

export class BookingExpiredException extends DomainException {
  constructor(bookingCode: string) {
    super(`Booking with code ${bookingCode} has expired.`, 'BOOKING_EXPIRED');
  }
}

export class BookingAlreadyConfirmedException extends DomainException {
  constructor(bookingCode: string) {
    super(`Booking with code ${bookingCode} has already been confirmed.`, 'BOOKING_ALREADY_CONFIRMED');
  }
}

export class InvalidBookingStatusTransitionException extends DomainException {
  constructor(from: string, to: string) {
    super(`Cannot transition booking from status "${from}" to "${to}".`, 'INVALID_STATUS_TRANSITION');
  }
}
