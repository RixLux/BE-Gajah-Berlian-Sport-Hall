export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export interface PaymentItemDetail {
  id: string;
  price: number;
  quantity: number;
  name: string;
}

export interface PaymentCustomerDetail {
  firstName: string;
  email: string;
  phone?: string | null;
}

export interface CreateSnapTransactionParams {
  orderId: string;
  grossAmount: number;
  items: PaymentItemDetail[];
  customer: PaymentCustomerDetail;
  expiryMinutes?: number;
}

export interface SnapTransactionResult {
  token: string;
  redirectUrl: string;
}

export interface MidtransTransactionStatus {
  transactionStatus: string;
  fraudStatus?: string;
  paymentType?: string;
  transactionId?: string;
  rawPayload?: Record<string, any>;
}

export interface IPaymentGateway {
  createSnapTransaction(params: CreateSnapTransactionParams): Promise<SnapTransactionResult>;
  getTransactionStatus?(orderId: string): Promise<MidtransTransactionStatus | null>;
  verifyWebhookSignature(
    orderId: string,
    statusCode: string,
    grossAmount: string,
    signatureKey: string,
  ): boolean;
}
