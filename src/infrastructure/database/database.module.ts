import { Global, Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { PrismaUserRepository } from './repositories/PrismaUserRepository';
import { PrismaCourtRepository } from './repositories/PrismaCourtRepository';
import { PrismaVenueRepository } from './repositories/PrismaVenueRepository';
import { PrismaBookingRepository } from './repositories/PrismaBookingRepository';
import { PrismaPaymentRepository } from './repositories/PrismaPaymentRepository';
import { PrismaMaintenanceRepository } from './repositories/PrismaMaintenanceRepository';
import { PrismaWebhookLogRepository } from './repositories/PrismaWebhookLogRepository';

import { USER_REPOSITORY } from '../../core/domain/user/ports/IUserRepository';
import { COURT_REPOSITORY } from '../../core/domain/court/ports/ICourtRepository';
import { VENUE_REPOSITORY } from '../../core/domain/court/ports/IVenueRepository';
import { BOOKING_REPOSITORY } from '../../core/domain/booking/ports/IBookingRepository';
import { PAYMENT_REPOSITORY } from '../../core/domain/payment/ports/IPaymentRepository';
import { MAINTENANCE_REPOSITORY } from '../../core/application/ports/IMaintenanceRepository';
import { WEBHOOK_LOG_REPOSITORY } from '../../core/application/ports/IWebhookLogRepository';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [
    {
      provide: USER_REPOSITORY,
      useClass: PrismaUserRepository,
    },
    {
      provide: COURT_REPOSITORY,
      useClass: PrismaCourtRepository,
    },
    {
      provide: VENUE_REPOSITORY,
      useClass: PrismaVenueRepository,
    },
    {
      provide: BOOKING_REPOSITORY,
      useClass: PrismaBookingRepository,
    },
    {
      provide: PAYMENT_REPOSITORY,
      useClass: PrismaPaymentRepository,
    },
    {
      provide: MAINTENANCE_REPOSITORY,
      useClass: PrismaMaintenanceRepository,
    },
    {
      provide: WEBHOOK_LOG_REPOSITORY,
      useClass: PrismaWebhookLogRepository,
    },
    PrismaUserRepository,
    PrismaCourtRepository,
    PrismaVenueRepository,
    PrismaBookingRepository,
    PrismaPaymentRepository,
    PrismaMaintenanceRepository,
    PrismaWebhookLogRepository,
  ],
  exports: [
    PrismaModule,
    USER_REPOSITORY,
    COURT_REPOSITORY,
    VENUE_REPOSITORY,
    BOOKING_REPOSITORY,
    PAYMENT_REPOSITORY,
    MAINTENANCE_REPOSITORY,
    WEBHOOK_LOG_REPOSITORY,
    PrismaUserRepository,
    PrismaCourtRepository,
    PrismaVenueRepository,
    PrismaBookingRepository,
    PrismaPaymentRepository,
    PrismaMaintenanceRepository,
    PrismaWebhookLogRepository,
  ],
})
export class DatabaseModule {}
