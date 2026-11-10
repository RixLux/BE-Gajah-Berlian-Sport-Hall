import { BookingStatus } from '../../../domain/booking/entities/BookingStatus';

export interface CreateBookingCommand {
  courtId: string;
  userId: string;
  date: string; // YYYY-MM-DD
  startHour: number;
  duration: number;
  notes?: string | null;
  idempotencyKey?: string | null;
}

export interface BookingResponseDto {
  id: string;
  bookingCode: string;
  userId: string;
  courtId: string;
  courtName?: string;
  date: string;
  startHour: number;
  duration: number;
  endHour: number;
  timeLabel: string;
  hourlyRate: number;
  serviceFee: number;
  totalAmount: number;
  status: BookingStatus;
  expiresAt: string;
  notes?: string | null;
  createdAt: string;
}
