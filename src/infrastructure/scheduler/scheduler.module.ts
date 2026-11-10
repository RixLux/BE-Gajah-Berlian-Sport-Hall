import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { BookingExpirationScheduler } from './booking-expiration.scheduler';

@Module({
  imports: [ScheduleModule.forRoot()],
  providers: [BookingExpirationScheduler],
  exports: [BookingExpirationScheduler],
})
export class SchedulerInfrastructureModule {}
