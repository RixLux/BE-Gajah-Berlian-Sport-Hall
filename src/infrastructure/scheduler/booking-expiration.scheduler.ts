import { Injectable, Logger, Inject } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { IBookingRepository, BOOKING_REPOSITORY } from '../../core/domain/booking/ports/IBookingRepository';
import { ISlotHoldManager, SLOT_HOLD_MANAGER } from '../../core/application/ports/ISlotHoldManager';
import { ExpireStaleBookingsUseCase } from '../../core/application/booking/commands/ExpireStaleBookingsUseCase';

@Injectable()
export class BookingExpirationScheduler {
  private readonly logger = new Logger(BookingExpirationScheduler.name);
  private readonly expireUseCase: ExpireStaleBookingsUseCase;

  constructor(
    @Inject(BOOKING_REPOSITORY)
    private readonly bookingRepository: IBookingRepository,
    @Inject(SLOT_HOLD_MANAGER)
    private readonly slotHoldManager: ISlotHoldManager,
  ) {
    this.expireUseCase = new ExpireStaleBookingsUseCase(
      this.bookingRepository,
      this.slotHoldManager,
    );
  }

  // Runs every 60 seconds
  @Cron(CronExpression.EVERY_MINUTE)
  async handleCron() {
    try {
      const now = new Date();
      const expiredCount = await this.expireUseCase.execute(now);
      if (expiredCount > 0) {
        this.logger.log(`🧹 Cleaned up ${expiredCount} expired booking reservation(s) and released slot holds.`);
      }
    } catch (error: any) {
      this.logger.error(`Error during stale booking expiration: ${error.message}`, error.stack);
    }
  }
}
