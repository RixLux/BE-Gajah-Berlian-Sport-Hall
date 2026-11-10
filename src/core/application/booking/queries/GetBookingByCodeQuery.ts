import { IBookingRepository } from '../../../domain/booking/ports/IBookingRepository';
import { ICourtRepository } from '../../../domain/court/ports/ICourtRepository';
import { IPaymentRepository } from '../../../domain/payment/ports/IPaymentRepository';
import { BookingResponseDto } from '../dtos/BookingDtos';
import { DomainException } from '../../../domain/common/DomainException';

export interface BookingDetailResponseDto extends BookingResponseDto {
  payment?: {
    paymentCode: string;
    status: string;
    method?: string | null;
    snapToken?: string | null;
    snapRedirectUrl?: string | null;
    qrString?: string | null;
    paidAt?: string | null;
  } | null;
}

export class GetBookingByCodeQuery {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly courtRepository: ICourtRepository,
    private readonly paymentRepository: IPaymentRepository,
  ) {}

  async execute(bookingCode: string): Promise<BookingDetailResponseDto> {
    const booking = await this.bookingRepository.findByCode(bookingCode);
    if (!booking) {
      throw new DomainException(`Booking with code "${bookingCode}" not found.`, 'BOOKING_NOT_FOUND');
    }

    const court = await this.courtRepository.findById(booking.courtId);
    const payment = await this.paymentRepository.findByBookingId(booking.id);

    const year = booking.timeSlot.bookingDate.getUTCFullYear();
    const month = String(booking.timeSlot.bookingDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(booking.timeSlot.bookingDate.getUTCDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    return {
      id: booking.id,
      bookingCode: booking.bookingCode.value,
      userId: booking.userId,
      courtId: booking.courtId,
      courtName: court?.name,
      date: dateStr,
      startHour: booking.timeSlot.startHour,
      duration: booking.timeSlot.duration.hours,
      endHour: booking.timeSlot.endHour,
      timeLabel: `${String(booking.timeSlot.startHour).padStart(2, '0')}:00 - ${String(booking.timeSlot.endHour).padStart(2, '0')}:00`,
      hourlyRate: booking.price.hourlyRate,
      serviceFee: booking.price.serviceFee,
      totalAmount: booking.price.totalAmount,
      status: booking.status,
      expiresAt: booking.expiresAt.toISOString(),
      notes: booking.notes,
      createdAt: booking.createdAt.toISOString(),
      payment: payment
        ? {
            paymentCode: payment.paymentCode.value,
            status: payment.status,
            method: payment.paymentMethod,
            snapToken: payment.snapToken,
            snapRedirectUrl: payment.snapRedirectUrl,
            qrString: payment.qrString,
            paidAt: payment.paidAt?.toISOString() ?? null,
          }
        : null,
    };
  }
}
