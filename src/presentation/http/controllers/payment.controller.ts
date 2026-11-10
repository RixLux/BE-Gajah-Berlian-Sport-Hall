import { Controller, Get, HttpCode, HttpStatus, Inject, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IBookingRepository, BOOKING_REPOSITORY } from '../../../core/domain/booking/ports/IBookingRepository';
import { IPaymentRepository, PAYMENT_REPOSITORY } from '../../../core/domain/payment/ports/IPaymentRepository';
import { ICourtRepository, COURT_REPOSITORY } from '../../../core/domain/court/ports/ICourtRepository';
import { IUserRepository, USER_REPOSITORY } from '../../../core/domain/user/ports/IUserRepository';
import { IPaymentGateway, PAYMENT_GATEWAY } from '../../../core/application/ports/IPaymentGateway';
import { CreatePaymentSessionUseCase } from '../../../core/application/payment/CreatePaymentSessionUseCase';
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
  @ApiOperation({ summary: 'Check current payment status from backend' })
  @ApiResponse({ status: 200, description: 'Current payment status returned' })
  async checkPaymentStatus(@Param('paymentCode') paymentCode: string) {
    const payment = await this.paymentRepository.findByPaymentCode(paymentCode);
    if (!payment) {
      throw new DomainException(`Payment record "${paymentCode}" not found.`, 'PAYMENT_NOT_FOUND');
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
