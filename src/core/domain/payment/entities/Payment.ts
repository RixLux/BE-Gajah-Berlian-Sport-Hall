import { Entity } from '../../common/Entity';
import { PaymentCode } from '../value-objects/PaymentCode';
import { PaymentMethod, PaymentProvider, PaymentStatus } from './PaymentEnums';

export interface PaymentProps {
  bookingId: string;
  paymentCode: PaymentCode;
  provider: PaymentProvider;
  paymentMethod?: PaymentMethod | null;
  status: PaymentStatus;
  grossAmount: number;
  midtransTransactionId?: string | null;
  snapToken?: string | null;
  snapRedirectUrl?: string | null;
  qrString?: string | null;
  payloadJson?: Record<string, any> | null;
  paidAt?: Date | null;
}

export class Payment extends Entity<PaymentProps> {
  private constructor(id: string, props: PaymentProps, createdAt?: Date, updatedAt?: Date) {
    super(id, props, createdAt, updatedAt);
  }

  public static create(
    id: string,
    bookingId: string,
    grossAmount: number,
    paymentCode?: PaymentCode,
    provider: PaymentProvider = PaymentProvider.MIDTRANS,
    createdAt?: Date,
    updatedAt?: Date,
  ): Payment {
    if (!bookingId) {
      throw new Error('Payment must be associated with a booking ID');
    }
    if (!Number.isInteger(grossAmount) || grossAmount <= 0) {
      throw new Error(`Gross amount must be a positive integer, received: ${grossAmount}`);
    }

    const code = paymentCode ?? PaymentCode.generate(createdAt ?? new Date());

    return new Payment(
      id,
      {
        bookingId,
        paymentCode: code,
        provider,
        paymentMethod: null,
        status: PaymentStatus.PENDING,
        grossAmount,
        midtransTransactionId: null,
        snapToken: null,
        snapRedirectUrl: null,
        qrString: null,
        payloadJson: null,
        paidAt: null,
      },
      createdAt,
      updatedAt,
    );
  }

  public static reconstruct(
    id: string,
    props: PaymentProps,
    createdAt: Date,
    updatedAt: Date,
  ): Payment {
    return new Payment(id, props, createdAt, updatedAt);
  }

  get bookingId(): string {
    return this._props.bookingId;
  }

  get paymentCode(): PaymentCode {
    return this._props.paymentCode;
  }

  get provider(): PaymentProvider {
    return this._props.provider;
  }

  get paymentMethod(): PaymentMethod | null | undefined {
    return this._props.paymentMethod;
  }

  get status(): PaymentStatus {
    return this._props.status;
  }

  get grossAmount(): number {
    return this._props.grossAmount;
  }

  get midtransTransactionId(): string | null | undefined {
    return this._props.midtransTransactionId;
  }

  get snapToken(): string | null | undefined {
    return this._props.snapToken;
  }

  get snapRedirectUrl(): string | null | undefined {
    return this._props.snapRedirectUrl;
  }

  get qrString(): string | null | undefined {
    return this._props.qrString;
  }

  get payloadJson(): Record<string, any> | null | undefined {
    return this._props.payloadJson;
  }

  get paidAt(): Date | null | undefined {
    return this._props.paidAt;
  }

  public setSnapDetails(token: string, redirectUrl: string, qrString?: string | null): void {
    this._props.snapToken = token;
    this._props.snapRedirectUrl = redirectUrl;
    if (qrString) {
      this._props.qrString = qrString;
    }
    this._updatedAt = new Date();
  }

  public markSettlement(
    midtransTransactionId: string,
    paymentMethod: PaymentMethod,
    paidAt: Date = new Date(),
    payloadJson?: Record<string, any> | null,
  ): void {
    if (this._props.status === PaymentStatus.SETTLEMENT) {
      return; // Already settled, idempotent
    }
    this._props.status = PaymentStatus.SETTLEMENT;
    this._props.midtransTransactionId = midtransTransactionId;
    this._props.paymentMethod = paymentMethod;
    this._props.paidAt = paidAt;
    if (payloadJson) {
      this._props.payloadJson = payloadJson;
    }
    this._updatedAt = new Date();
  }

  public markExpired(payloadJson?: Record<string, any> | null): void {
    if (this._props.status === PaymentStatus.SETTLEMENT) {
      return; // Settle status cannot be overwritten by expire
    }
    this._props.status = PaymentStatus.EXPIRE;
    if (payloadJson) {
      this._props.payloadJson = payloadJson;
    }
    this._updatedAt = new Date();
  }

  public markCancelled(payloadJson?: Record<string, any> | null): void {
    if (this._props.status === PaymentStatus.SETTLEMENT) {
      return;
    }
    this._props.status = PaymentStatus.CANCEL;
    if (payloadJson) {
      this._props.payloadJson = payloadJson;
    }
    this._updatedAt = new Date();
  }

  public markDenied(payloadJson?: Record<string, any> | null): void {
    if (this._props.status === PaymentStatus.SETTLEMENT) {
      return;
    }
    this._props.status = PaymentStatus.DENY;
    if (payloadJson) {
      this._props.payloadJson = payloadJson;
    }
    this._updatedAt = new Date();
  }
}
