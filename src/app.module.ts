import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { DatabaseModule } from './infrastructure/database/database.module';
import { CacheModule } from './infrastructure/cache/cache.module';
import { PaymentInfrastructureModule } from './infrastructure/payment/payment.module';
import { AuthInfrastructureModule } from './infrastructure/auth/auth-infrastructure.module';
import { SchedulerInfrastructureModule } from './infrastructure/scheduler/scheduler.module';
import { PresentationModule } from './presentation/presentation.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.local'],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),
    DatabaseModule,
    CacheModule,
    PaymentInfrastructureModule,
    AuthInfrastructureModule,
    SchedulerInfrastructureModule,
    PresentationModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
