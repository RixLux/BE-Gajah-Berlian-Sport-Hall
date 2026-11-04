import { Payment } from './entities/Payment';
import { PaymentMethod, PaymentProvider, PaymentStatus } from './entities/PaymentEnums';
import { PaymentCode } from './value-objects/PaymentCode';

describe('Payment Domain', () => {
  describe('PaymentCode Value Object', () => {
    it('should generate valid formatted payment code', () => {
      const code = PaymentCode.generate(new Date('2026-11-04'));
      expect(code.value).toMatch(/^PAY-GB-20261104-[A-Z0-9]{4}$/);
      expect(code.toString()).toBe(code.value);
    });

    it('should throw for invalid code formats', () => {
      expect(() => PaymentCode.create('INVALID-CODE')).toThrow('Invalid payment code format');
    });
  });

  describe('Payment Entity', () => {
    it('should create payment in PENDING status', () => {
      const payment = Payment.create('p-1', 'b-1', 82000);

      expect(payment.id).toBe('p-1');
      expect(payment.bookingId).toBe('b-1');
      expect(payment.grossAmount).toBe(82000);
      expect(payment.provider).toBe(PaymentProvider.MIDTRANS);
      expect(payment.status).toBe(PaymentStatus.PENDING);
      expect(payment.paidAt).toBeNull();
    });

    it('should set snap details properly', () => {
      const payment = Payment.create('p-1', 'b-1', 82000);
      payment.setSnapDetails('token-xyz', 'https://app.midtrans.com/snap/v2/vtweb/token-xyz', 'raw-qr-string');

      expect(payment.snapToken).toBe('token-xyz');
      expect(payment.snapRedirectUrl).toBe('https://app.midtrans.com/snap/v2/vtweb/token-xyz');
      expect(payment.qrString).toBe('raw-qr-string');
    });

    it('should transition to SETTLEMENT on successful payment', () => {
      const payment = Payment.create('p-1', 'b-1', 82000);
      const paidDate = new Date();
      payment.markSettlement('trx-12345', PaymentMethod.QRIS, paidDate, { signature: 'valid' });

      expect(payment.status).toBe(PaymentStatus.SETTLEMENT);
      expect(payment.midtransTransactionId).toBe('trx-12345');
      expect(payment.paymentMethod).toBe(PaymentMethod.QRIS);
      expect(payment.paidAt).toBe(paidDate);
      expect(payment.payloadJson).toEqual({ signature: 'valid' });
    });

    it('should remain in SETTLEMENT if expire or cancel event arrives later', () => {
      const payment = Payment.create('p-1', 'b-1', 82000);
      payment.markSettlement('trx-12345', PaymentMethod.QRIS);

      // Expire notification arrives out of order
      payment.markExpired({ status: 'expire' });
      expect(payment.status).toBe(PaymentStatus.SETTLEMENT);

      // Cancel notification arrives out of order
      payment.markCancelled({ status: 'cancel' });
      expect(payment.status).toBe(PaymentStatus.SETTLEMENT);
    });

    it('should transition to EXPIRE from PENDING', () => {
      const payment = Payment.create('p-1', 'b-1', 82000);
      payment.markExpired({ reason: '15m window elapsed' });

      expect(payment.status).toBe(PaymentStatus.EXPIRE);
    });
  });
});
