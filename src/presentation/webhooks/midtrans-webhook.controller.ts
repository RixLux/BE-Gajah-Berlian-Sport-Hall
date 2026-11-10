import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IPaymentGateway, PAYMENT_GATEWAY } from '../../core/application/ports/IPaymentGateway';
import { IPaymentRepository, PAYMENT_REPOSITORY } from '../../core/domain/payment/ports/IPaymentRepository';
import { IBookingRepository, BOOKING_REPOSITORY } from '../../core/domain/booking/ports/IBookingRepository';
import { IWebhookLogRepository, WEBHOOK_LOG_REPOSITORY } from '../../core/application/ports/IWebhookLogRepository';
import { ISlotHoldManager, SLOT_HOLD_MANAGER } from '../../core/application/ports/ISlotHoldManager';
import {
  ProcessMidtransWebhookUseCase,
  MidtransWebhookPayload,
} from '../../core/application/payment/ProcessMidtransWebhookUseCase';

@ApiTags('Webhooks')
@Controller('payments')
export class MidtransWebhookController {
  private readonly processWebhookUseCase: ProcessMidtransWebhookUseCase;

  constructor(
    @Inject(PAYMENT_GATEWAY)
    private readonly paymentGateway: IPaymentGateway,
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,
    @Inject(BOOKING_REPOSITORY)
    private readonly bookingRepository: IBookingRepository,
    @Inject(WEBHOOK_LOG_REPOSITORY)
    private readonly webhookLogRepository: IWebhookLogRepository,
    @Inject(SLOT_HOLD_MANAGER)
    private readonly slotHoldManager: ISlotHoldManager,
  ) {
    this.processWebhookUseCase = new ProcessMidtransWebhookUseCase(
      this.paymentGateway,
      this.paymentRepository,
      this.bookingRepository,
      this.webhookLogRepository,
      this.slotHoldManager,
    );
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Asynchronous server-to-server notification handler for Midtrans payment updates' })
  @ApiResponse({ status: 200, description: 'Webhook acknowledged and processed' })
  async handleWebhook(@Body() payload: MidtransWebhookPayload) {
    await this.processWebhookUseCase.execute(payload);
    return { status: 'ok', message: 'Webhook processed successfully' };
  }
}
