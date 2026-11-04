import { Booking } from '../entities/Booking';

export const BOOKING_REPOSITORY = Symbol('BOOKING_REPOSITORY');

export interface IBookingRepository {
  findById(id: string): Promise<Booking | null>;
  findByCode(code: string): Promise<Booking | null>;
  findByCourtAndDate(courtId: string, date: Date): Promise<Booking[]>;
  findByUserId(userId: string): Promise<Booking[]>;
  findExpiredPendingBookings(cutoffTime: Date): Promise<Booking[]>;
  findAll(limit?: number, offset?: number): Promise<Booking[]>;
  save(booking: Booking): Promise<void>;
  count(): Promise<number>;
}
