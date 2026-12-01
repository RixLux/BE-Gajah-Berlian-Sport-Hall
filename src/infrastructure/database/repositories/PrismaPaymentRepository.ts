import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { IPaymentRepository } from '../../../core/domain/payment/ports/IPaymentRepository';
import { Payment } from '../../../core/domain/payment/entities/Payment';
import { PaymentCode } from '../../../core/domain/payment/value-objects/PaymentCode';
import { PaymentMethod, PaymentProvider, PaymentStatus } from '../../../core/domain/payment/entities/PaymentEnums';
import { Payment as PrismaPayment } from '@prisma/client';

@Injectable()
export class PrismaPaymentRepository implements IPaymentRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(prismaPayment: PrismaPayment): Payment {
    const paymentCode = PaymentCode.create(prismaPayment.paymentCode);

    return Payment.reconstruct(
      prismaPayment.id,
      {
        bookingId: prismaPayment.bookingId,
        paymentCode,
        provider: prismaPayment.provider as PaymentProvider,
        paymentMethod: prismaPayment.paymentMethod as PaymentMethod | null,
        status: prismaPayment.status as PaymentStatus,
        grossAmount: prismaPayment.grossAmount,
        midtransTransactionId: prismaPayment.midtransTransactionId,
        snapToken: prismaPayment.snapToken,
        snapRedirectUrl: prismaPayment.snapRedirectUrl,
        qrString: prismaPayment.qrString,
        payloadJson: prismaPayment.payloadJson as Record<string, any> | null,
        paidAt: prismaPayment.paidAt,
      },
      prismaPayment.createdAt,
      prismaPayment.updatedAt,
    );
  }

  async findById(id: string): Promise<Payment | null> {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    return payment ? this.toDomain(payment) : null;
  }

  async findByBookingId(bookingId: string): Promise<Payment | null> {
    const payment = await this.prisma.payment.findUnique({
      where: { bookingId },
    });
    return payment ? this.toDomain(payment) : null;
  }

  async findByPaymentCode(paymentCode: string): Promise<Payment | null> {
    const payment = await this.prisma.payment.findUnique({
      where: { paymentCode },
    });
    return payment ? this.toDomain(payment) : null;
  }

  async findByMidtransTransactionId(transactionId: string): Promise<Payment | null> {
    const payment = await this.prisma.payment.findUnique({
      where: { midtransTransactionId: transactionId },
    });
    return payment ? this.toDomain(payment) : null;
  }

  async save(payment: Payment): Promise<void> {
    await this.prisma.payment.upsert({
      where: { bookingId: payment.bookingId },
      create: {
        id: payment.id,
        bookingId: payment.bookingId,
        paymentCode: payment.paymentCode.value,
        provider: payment.provider,
        paymentMethod: payment.paymentMethod,
        status: payment.status,
        grossAmount: payment.grossAmount,
        midtransTransactionId: payment.midtransTransactionId,
        snapToken: payment.snapToken,
        snapRedirectUrl: payment.snapRedirectUrl,
        qrString: payment.qrString,
        payloadJson: payment.payloadJson ?? undefined,
        paidAt: payment.paidAt,
        createdAt: payment.createdAt,
        updatedAt: payment.updatedAt,
      },
      update: {
        paymentCode: payment.paymentCode.value,
        provider: payment.provider,
        paymentMethod: payment.paymentMethod,
        status: payment.status,
        grossAmount: payment.grossAmount,
        midtransTransactionId: payment.midtransTransactionId,
        snapToken: payment.snapToken,
        snapRedirectUrl: payment.snapRedirectUrl,
        qrString: payment.qrString,
        payloadJson: payment.payloadJson ?? undefined,
        paidAt: payment.paidAt,
        updatedAt: payment.updatedAt,
      },
    });
  }
}
