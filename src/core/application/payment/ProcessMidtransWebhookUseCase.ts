import { IBookingRepository } from '../../domain/booking/ports/IBookingRepository';
import { IPaymentRepository } from '../../domain/payment/ports/IPaymentRepository';
import { IPaymentGateway } from '../ports/IPaymentGateway';
import { IWebhookLogRepository } from '../ports/IWebhookLogRepository';
import { ISlotHoldManager } from '../ports/ISlotHoldManager';
import { PaymentMethod } from '../../domain/payment/entities/PaymentEnums';
import { DomainException } from '../../domain/common/DomainException';

export interface MidtransWebhookPayload {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
  fraud_status?: string;
  payment_type?: string;
  transaction_id: string;
  settlement_time?: string;
  transaction_time?: string;
  [key: string]: any;
}

export class ProcessMidtransWebhookUseCase {
  constructor(
    private readonly paymentGateway: IPaymentGateway,
    private readonly paymentRepository: IPaymentRepository,
    private readonly bookingRepository: IBookingRepository,
    private readonly webhookLogRepository: IWebhookLogRepository,
    private readonly slotHoldManager: ISlotHoldManager,
  ) {}

  async execute(payload: MidtransWebhookPayload, now: Date = new Date()): Promise<void> {
    // 1. Cryptographic SHA-512 signature check
    const isSignatureValid = this.paymentGateway.verifyWebhookSignature(
      payload.order_id,
      payload.status_code,
      payload.gross_amount,
      payload.signature_key,
    );

    if (!isSignatureValid) {
      throw new DomainException('Invalid Midtrans webhook signature.', 'INVALID_SIGNATURE');
    }

    // 2. Idempotency Check
    const eventId = `${payload.transaction_id}:${payload.transaction_status}`;
    const alreadyProcessed = await this.webhookLogRepository.exists(eventId);
    if (alreadyProcessed) {
      return; // Already processed idempotently
    }

    // 3. Find payment record by paymentCode (which is passed as order_id)
    const payment = await this.paymentRepository.findByPaymentCode(payload.order_id);
    if (!payment) {
      throw new DomainException(`Payment record with code "${payload.order_id}" not found.`, 'PAYMENT_NOT_FOUND');
    }

    const booking = await this.bookingRepository.findById(payment.bookingId);
    if (!booking) {
      throw new DomainException(`Booking "${payment.bookingId}" not found for payment.`, 'BOOKING_NOT_FOUND');
    }

    const status = payload.transaction_status;
    const fraud = payload.fraud_status;

    const mapPaymentMethod = (type?: string): PaymentMethod => {
      switch (type) {
        case 'qris':
          return PaymentMethod.QRIS;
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

    const year = booking.timeSlot.bookingDate.getUTCFullYear();
    const month = String(booking.timeSlot.bookingDate.getUTCMonth() + 1).padStart(2, '0');
    const day = String(booking.timeSlot.bookingDate.getUTCDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    // 4. State Machine Transition
    if (status === 'capture') {
      if (fraud === 'accept') {
        payment.markSettlement(payload.transaction_id, mapPaymentMethod(payload.payment_type), now, payload);
        booking.confirmPayment(now);
      }
    } else if (status === 'settlement') {
      payment.markSettlement(payload.transaction_id, mapPaymentMethod(payload.payment_type), now, payload);
      booking.confirmPayment(now);
    } else if (status === 'cancel' || status === 'deny') {
      payment.markCancelled(payload);
      booking.cancel(`Payment ${status}`);
      await this.slotHoldManager.releaseHold(
        booking.courtId,
        dateStr,
        booking.timeSlot.startHour,
        booking.timeSlot.duration.hours,
      );
    } else if (status === 'expire') {
      payment.markExpired(payload);
      booking.markExpired(now);
      await this.slotHoldManager.releaseHold(
        booking.courtId,
        dateStr,
        booking.timeSlot.startHour,
        booking.timeSlot.duration.hours,
      );
    }

    await this.paymentRepository.save(payment);
    await this.bookingRepository.save(booking);

    // 5. Record event in webhook log ledger
    await this.webhookLogRepository.record(eventId, 'MIDTRANS', payload);
  }
}
