import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis/redis.service';
import { RedisLockManager } from './redis/RedisLockManager';
import { RedisSlotHoldManager } from './redis/RedisSlotHoldManager';
import { LOCK_MANAGER } from '../../core/application/ports/ILockManager';
import { SLOT_HOLD_MANAGER } from '../../core/application/ports/ISlotHoldManager';

@Global()
@Module({
  providers: [
    RedisService,
    {
      provide: LOCK_MANAGER,
      useClass: RedisLockManager,
    },
    {
      provide: SLOT_HOLD_MANAGER,
      useClass: RedisSlotHoldManager,
    },
    RedisLockManager,
    RedisSlotHoldManager,
  ],
  exports: [RedisService, LOCK_MANAGER, SLOT_HOLD_MANAGER, RedisLockManager, RedisSlotHoldManager],
})
export class CacheModule {}
