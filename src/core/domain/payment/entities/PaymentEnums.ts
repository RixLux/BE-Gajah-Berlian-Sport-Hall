export enum PaymentStatus {
  PENDING = 'PENDING',
  SETTLEMENT = 'SETTLEMENT',
  EXPIRE = 'EXPIRE',
  CANCEL = 'CANCEL',
  DENY = 'DENY',
  REFUND = 'REFUND',
}

export enum PaymentProvider {
  MIDTRANS = 'MIDTRANS',
}

export enum PaymentMethod {
  QRIS = 'QRIS',
  GOPAY = 'GOPAY',
  BCA_VA = 'BCA_VA',
  MANDIRI_VA = 'MANDIRI_VA',
  BRI_VA = 'BRI_VA',
  BNI_VA = 'BNI_VA',
  CREDIT_CARD = 'CREDIT_CARD',
}
