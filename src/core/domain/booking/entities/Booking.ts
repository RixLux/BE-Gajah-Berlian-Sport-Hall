import { Entity } from '../../common/Entity';
import { BookingCode } from '../value-objects/BookingCode';
import { TimeSlot } from '../value-objects/TimeSlot';
import { BookingPrice } from '../value-objects/BookingPrice';
import { BookingStatus } from './BookingStatus';
import {
  BookingAlreadyConfirmedException,
  BookingExpiredException,
  InvalidBookingStatusTransitionException,
} from '../exceptions/BookingExceptions';

export interface BookingProps {
  bookingCode: BookingCode;
  userId: string;
  courtId: string;
  timeSlot: TimeSlot;
  price: BookingPrice;
  status: BookingStatus;
  idempotencyKey?: string | null;
  expiresAt: Date;
  notes?: string | null;
}

export class Booking extends Entity<BookingProps> {
  public static readonly HOLD_TTL_MINUTES = 15;

  private constructor(id: string, props: BookingProps, createdAt?: Date, updatedAt?: Date) {
    super(id, props, createdAt, updatedAt);
  }

  public static create(
    id: string,
    userId: string,
    courtId: string,
    timeSlot: TimeSlot,
    price: BookingPrice,
    bookingCode?: BookingCode,
    idempotencyKey?: string | null,
    notes?: string | null,
    now: Date = new Date(),
  ): Booking {
    const code = bookingCode ?? BookingCode.generate(now);
    const expiresAt = new Date(now.getTime() + Booking.HOLD_TTL_MINUTES * 60 * 1000);

    return new Booking(
      id,
      {
        bookingCode: code,
        userId,
        courtId,
        timeSlot,
        price,
        status: BookingStatus.PENDING_PAYMENT,
        idempotencyKey: idempotencyKey ?? null,
        expiresAt,
        notes: notes ? notes.trim() : null,
      },
      now,
      now,
    );
  }

  public static reconstruct(
    id: string,
    props: BookingProps,
    createdAt: Date,
    updatedAt: Date,
  ): Booking {
    return new Booking(id, props, createdAt, updatedAt);
  }

  get bookingCode(): BookingCode {
    return this._props.bookingCode;
  }

  get userId(): string {
    return this._props.userId;
  }

  get courtId(): string {
    return this._props.courtId;
  }

  get timeSlot(): TimeSlot {
    return this._props.timeSlot;
  }

  get price(): BookingPrice {
    return this._props.price;
  }

  get status(): BookingStatus {
    return this._props.status;
  }

  get idempotencyKey(): string | null | undefined {
    return this._props.idempotencyKey;
  }

  get expiresAt(): Date {
    return this._props.expiresAt;
  }

  get notes(): string | null | undefined {
    return this._props.notes;
  }

  public isExpired(now: Date = new Date()): boolean {
    return this._props.status === BookingStatus.PENDING_PAYMENT && now.getTime() > this._props.expiresAt.getTime();
  }

  public canBePaid(now: Date = new Date()): boolean {
    return this._props.status === BookingStatus.PENDING_PAYMENT && !this.isExpired(now);
  }

  public confirmPayment(now: Date = new Date()): void {
    if (this._props.status === BookingStatus.CONFIRMED) {
      throw new BookingAlreadyConfirmedException(this._props.bookingCode.value);
    }

    if (this._props.status !== BookingStatus.PENDING_PAYMENT) {
      throw new InvalidBookingStatusTransitionException(this._props.status, BookingStatus.CONFIRMED);
    }

    if (this.isExpired(now)) {
      this._props.status = BookingStatus.EXPIRED;
      this._updatedAt = now;
      throw new BookingExpiredException(this._props.bookingCode.value);
    }

    this._props.status = BookingStatus.CONFIRMED;
    this._updatedAt = now;
  }

  public markExpired(now: Date = new Date()): void {
    if (this._props.status === BookingStatus.CONFIRMED) {
      throw new InvalidBookingStatusTransitionException(this._props.status, BookingStatus.EXPIRED);
    }
    this._props.status = BookingStatus.EXPIRED;
    this._updatedAt = now;
  }

  public cancel(reason?: string, now: Date = new Date()): void {
    if (this._props.status === BookingStatus.CANCELLED) {
      return;
    }
    if (this._props.status === BookingStatus.COMPLETED) {
      throw new InvalidBookingStatusTransitionException(this._props.status, BookingStatus.CANCELLED);
    }
    this._props.status = BookingStatus.CANCELLED;
    if (reason) {
      this._props.notes = this._props.notes ? `${this._props.notes} | Cancel reason: ${reason}` : `Cancel reason: ${reason}`;
    }
    this._updatedAt = now;
  }

  public complete(now: Date = new Date()): void {
    if (this._props.status !== BookingStatus.CONFIRMED) {
      throw new InvalidBookingStatusTransitionException(this._props.status, BookingStatus.COMPLETED);
    }
    this._props.status = BookingStatus.COMPLETED;
    this._updatedAt = now;
  }
}
