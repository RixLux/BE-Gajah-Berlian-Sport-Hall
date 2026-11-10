import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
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
    DatabaseModule,
    CacheModule,
    PaymentInfrastructureModule,
    AuthInfrastructureModule,
    SchedulerInfrastructureModule,
    PresentationModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
