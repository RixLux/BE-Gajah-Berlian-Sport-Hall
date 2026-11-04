import { Payment } from '../entities/Payment';

export const PAYMENT_REPOSITORY = Symbol('PAYMENT_REPOSITORY');

export interface IPaymentRepository {
  findById(id: string): Promise<Payment | null>;
  findByBookingId(bookingId: string): Promise<Payment | null>;
  findByPaymentCode(paymentCode: string): Promise<Payment | null>;
  findByMidtransTransactionId(transactionId: string): Promise<Payment | null>;
  save(payment: Payment): Promise<void>;
}
