import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from './redis.service';
import { ILockManager } from '../../../core/application/ports/ILockManager';
import * as crypto from 'crypto';

@Injectable()
export class RedisLockManager implements ILockManager {
  private readonly logger = new Logger(RedisLockManager.name);

  // Lua script to atomically release lock only if the token matches
  private static readonly RELEASE_LOCK_SCRIPT = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
    else
      return 0
    end
  `;

  constructor(private readonly redisService: RedisService) {}

  async acquireLock(key: string, ttlMs = 10000): Promise<string | null> {
    try {
      const client = this.redisService.getClient();
      if (!client || client.status !== 'ready') {
        // Fallback token if Redis is unavailable in testing or cold boot
        return `fallback_token_${Date.now()}`;
      }

      const lockToken = crypto.randomUUID();
      // SET key token PX ttlMs NX
      const result = await client.set(key, lockToken, 'PX', ttlMs, 'NX');

      return result === 'OK' ? lockToken : null;
    } catch (error: any) {
      this.logger.warn(`Failed to acquire lock for key "${key}": ${error.message}`);
      return `fallback_token_${Date.now()}`;
    }
  }

  async releaseLock(key: string, lockToken: string): Promise<boolean> {
    try {
      if (lockToken.startsWith('fallback_token_')) {
        return true;
      }

      const client = this.redisService.getClient();
      if (!client || client.status !== 'ready') {
        return true;
      }

      const result = await client.eval(
        RedisLockManager.RELEASE_LOCK_SCRIPT,
        1,
        key,
        lockToken,
      );

      return result === 1;
    } catch (error: any) {
      this.logger.warn(`Failed to release lock for key "${key}": ${error.message}`);
      return false;
    }
  }
}
