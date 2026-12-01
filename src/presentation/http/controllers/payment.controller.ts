import { Controller, Get, HttpCode, HttpStatus, Inject, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IBookingRepository, BOOKING_REPOSITORY } from '../../../core/domain/booking/ports/IBookingRepository';
import { IPaymentRepository, PAYMENT_REPOSITORY } from '../../../core/domain/payment/ports/IPaymentRepository';
import { ICourtRepository, COURT_REPOSITORY } from '../../../core/domain/court/ports/ICourtRepository';
import { IUserRepository, USER_REPOSITORY } from '../../../core/domain/user/ports/IUserRepository';
import { IPaymentGateway, PAYMENT_GATEWAY } from '../../../core/application/ports/IPaymentGateway';
import { ISlotHoldManager, SLOT_HOLD_MANAGER } from '../../../core/application/ports/ISlotHoldManager';
import { CreatePaymentSessionUseCase } from '../../../core/application/payment/CreatePaymentSessionUseCase';
import { PaymentMethod, PaymentStatus } from '../../../core/domain/payment/entities/PaymentEnums';
import { DomainException } from '../../../core/domain/common/DomainException';
import * as crypto from 'crypto';

@ApiTags('Payments')
@Controller()
export class PaymentController {
  private readonly createPaymentSessionUseCase: CreatePaymentSessionUseCase;

  constructor(
    @Inject(BOOKING_REPOSITORY)
    private readonly bookingRepository: IBookingRepository,
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,
    @Inject(COURT_REPOSITORY)
    private readonly courtRepository: ICourtRepository,
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    @Inject(PAYMENT_GATEWAY)
    private readonly paymentGateway: IPaymentGateway,
    @Inject(SLOT_HOLD_MANAGER)
    private readonly slotHoldManager: ISlotHoldManager,
  ) {
    this.createPaymentSessionUseCase = new CreatePaymentSessionUseCase(
      this.bookingRepository,
      this.paymentRepository,
      this.courtRepository,
      this.userRepository,
      this.paymentGateway,
      () => crypto.randomUUID(),
    );
  }

  @Post('bookings/:bookingCode/payment')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate Midtrans payment instructions / Snap Token for a pending booking' })
  @ApiResponse({ status: 200, description: 'Snap token and redirect URL generated' })
  async createPayment(@Param('bookingCode') bookingCode: string) {
    return this.createPaymentSessionUseCase.execute(bookingCode);
  }

  @Get('payments/:paymentCode/status')
  @ApiOperation({ summary: 'Check current payment status from backend (syncs with Midtrans if still pending)' })
  @ApiResponse({ status: 200, description: 'Current payment status returned' })
  async checkPaymentStatus(@Param('paymentCode') paymentCode: string) {
    const payment = await this.paymentRepository.findByPaymentCode(paymentCode);
    if (!payment) {
      throw new DomainException(`Payment record "${paymentCode}" not found.`, 'PAYMENT_NOT_FOUND');
    }

    if (payment.status === PaymentStatus.PENDING && this.paymentGateway.getTransactionStatus) {
      const remote = await this.paymentGateway.getTransactionStatus(paymentCode);
      if (remote) {
        const booking = await this.bookingRepository.findById(payment.bookingId);
        const now = new Date();
        const txStatus = remote.transactionStatus;
        const isPaid =
          txStatus === 'settlement' ||
          (txStatus === 'capture' && (!remote.fraudStatus || remote.fraudStatus === 'accept'));

        const mapMethod = (type?: string): PaymentMethod => {
          switch (type) {
            case 'gopay':
              return PaymentMethod.GOPAY;
            case 'credit_card':
              return PaymentMethod.CREDIT_CARD;
            case 'bank_transfer':
            case 'echannel':
              return PaymentMethod.BCA_VA;
            default:
              return PaymentMethod.QRIS;
          }
        };

        if (isPaid) {
          payment.markSettlement(
            remote.transactionId || paymentCode,
            mapMethod(remote.paymentType),
            now,
            remote.rawPayload,
          );
          await this.paymentRepository.save(payment);
          if (booking) {
            booking.confirmPayment(now);
            await this.bookingRepository.save(booking);
          }
        } else if (txStatus === 'expire' || txStatus === 'cancel' || txStatus === 'deny') {
          if (txStatus === 'expire') {
            payment.markExpired(remote.rawPayload);
          } else {
            payment.markCancelled(remote.rawPayload);
          }
          await this.paymentRepository.save(payment);
          if (booking) {
            if (txStatus === 'expire') {
              booking.markExpired(now);
            } else {
              booking.cancel(`Payment ${txStatus}`);
            }
            await this.bookingRepository.save(booking);
            const y = booking.timeSlot.bookingDate.getUTCFullYear();
            const m = String(booking.timeSlot.bookingDate.getUTCMonth() + 1).padStart(2, '0');
            const d = String(booking.timeSlot.bookingDate.getUTCDate()).padStart(2, '0');
            await this.slotHoldManager.releaseHold(
              booking.courtId,
              `${y}-${m}-${d}`,
              booking.timeSlot.startHour,
              booking.timeSlot.duration.hours,
            );
          }
        }
      }
    }

    return {
      paymentCode: payment.paymentCode.value,
      bookingId: payment.bookingId,
      status: payment.status,
      method: payment.paymentMethod,
      grossAmount: payment.grossAmount,
      paidAt: payment.paidAt?.toISOString() ?? null,
    };
  }
}
