import { RedisLockManager } from './redis/RedisLockManager';
import { RedisSlotHoldManager } from './redis/RedisSlotHoldManager';
import { RedisService } from './redis/redis.service';

describe('Cache Infrastructure', () => {
  let mockRedisService: RedisService;

  beforeEach(() => {
    mockRedisService = {
      getClient: jest.fn().mockReturnValue(null),
    } as unknown as RedisService;
  });

  describe('RedisLockManager', () => {
    it('should acquire and release lock gracefully with fallback if client not ready', async () => {
      const lockManager = new RedisLockManager(mockRedisService);
      const token = await lockManager.acquireLock('lock:test:1');

      expect(token).toBeDefined();
      expect(token?.startsWith('fallback_token_')).toBe(true);

      const released = await lockManager.releaseLock('lock:test:1', token!);
      expect(released).toBe(true);
    });
  });

  describe('RedisSlotHoldManager', () => {
    it('should hold slots and check hold status using in-memory fallback', async () => {
      const holdManager = new RedisSlotHoldManager(mockRedisService);

      const held = await holdManager.holdSlots('c-1', '2026-11-04', 9, 2, 'b-100', 3600);
      expect(held).toBe(true);

      const isHeld = await holdManager.isAnySlotHeld('c-1', '2026-11-04', 9, 2);
      expect(isHeld).toBe(true);

      const isNotHeld = await holdManager.isAnySlotHeld('c-1', '2026-11-04', 12, 1);
      expect(isNotHeld).toBe(false);

      const heldHours = await holdManager.getHeldHoursForCourtAndDate('c-1', '2026-11-04');
      expect(heldHours).toEqual([9, 10]);

      await holdManager.releaseHold('c-1', '2026-11-04', 9, 2);
      const isStillHeld = await holdManager.isAnySlotHeld('c-1', '2026-11-04', 9, 2);
      expect(isStillHeld).toBe(false);
    });
  });
});
