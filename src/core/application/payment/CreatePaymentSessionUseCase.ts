import { IBookingRepository } from '../../domain/booking/ports/IBookingRepository';
import { IPaymentRepository } from '../../domain/payment/ports/IPaymentRepository';
import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';
import { IUserRepository } from '../../domain/user/ports/IUserRepository';
import { IPaymentGateway } from '../ports/IPaymentGateway';
import { Payment } from '../../domain/payment/entities/Payment';
import { DomainException } from '../../domain/common/DomainException';

export interface PaymentSessionResponseDto {
  paymentCode: string;
  bookingCode: string;
  grossAmount: number;
  snapToken: string;
  snapRedirectUrl: string;
}

export class CreatePaymentSessionUseCase {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly paymentRepository: IPaymentRepository,
    private readonly courtRepository: ICourtRepository,
    private readonly userRepository: IUserRepository,
    private readonly paymentGateway: IPaymentGateway,
    private readonly idGenerator: () => string,
  ) {}

  async execute(bookingCode: string, now: Date = new Date()): Promise<PaymentSessionResponseDto> {
    const booking = await this.bookingRepository.findByCode(bookingCode);
    if (!booking) {
      throw new DomainException(`Booking with code "${bookingCode}" not found.`, 'BOOKING_NOT_FOUND');
    }

    if (!booking.canBePaid(now)) {
      if (booking.isExpired(now)) {
        booking.markExpired(now);
        await this.bookingRepository.save(booking);
        throw new DomainException(`Booking "${bookingCode}" has expired.`, 'BOOKING_EXPIRED');
      }
      throw new DomainException(
        `Booking cannot be paid. Current status: ${booking.status}.`,
        'INVALID_BOOKING_STATUS',
      );
    }

    // Check if payment already exists
    let payment = await this.paymentRepository.findByBookingId(booking.id);
    if (payment && payment.snapToken && payment.snapRedirectUrl) {
      return {
        paymentCode: payment.paymentCode.value,
        bookingCode: booking.bookingCode.value,
        grossAmount: payment.grossAmount,
        snapToken: payment.snapToken,
        snapRedirectUrl: payment.snapRedirectUrl,
      };
    }

    const court = await this.courtRepository.findById(booking.courtId);
    const user = await this.userRepository.findById(booking.userId);

    if (!payment) {
      payment = Payment.create(this.idGenerator(), booking.id, booking.price.totalAmount, undefined, undefined, now);
    }

    // Calculate remaining minutes for snap expiry
    const remainingMs = booking.expiresAt.getTime() - now.getTime();
    const expiryMinutes = Math.max(1, Math.floor(remainingMs / (60 * 1000)));

    const snapResult = await this.paymentGateway.createSnapTransaction({
      orderId: payment.paymentCode.value,
      grossAmount: payment.grossAmount,
      items: [
        {
          id: court ? court.id : 'court-rental',
          price: booking.price.hourlyRate,
          quantity: booking.timeSlot.duration.hours,
          name: `${court?.name ?? 'Badminton Court'} (${booking.timeSlot.duration.hours} jam)`,
        },
        {
          id: 'service-fee',
          price: booking.price.serviceFee,
          quantity: 1,
          name: 'Biaya Layanan',
        },
      ],
      customer: {
        firstName: user?.name ?? 'Customer',
        email: user?.email.value ?? 'customer@gajahberlian.com',
        phone: user?.phone,
      },
      expiryMinutes,
    });

    payment.setSnapDetails(snapResult.token, snapResult.redirectUrl);
    await this.paymentRepository.save(payment);

    return {
      paymentCode: payment.paymentCode.value,
      bookingCode: booking.bookingCode.value,
      grossAmount: payment.grossAmount,
      snapToken: snapResult.token,
      snapRedirectUrl: snapResult.redirectUrl,
    };
  }
}
