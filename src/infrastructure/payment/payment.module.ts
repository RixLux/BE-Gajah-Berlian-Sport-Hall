import { Global, Module } from '@nestjs/common';
import { MidtransPaymentGateway } from './midtrans/MidtransPaymentGateway';
import { PAYMENT_GATEWAY } from '../../core/application/ports/IPaymentGateway';

@Global()
@Module({
  providers: [
    {
      provide: PAYMENT_GATEWAY,
      useClass: MidtransPaymentGateway,
    },
    MidtransPaymentGateway,
  ],
  exports: [PAYMENT_GATEWAY, MidtransPaymentGateway],
})
export class PaymentInfrastructureModule {}
