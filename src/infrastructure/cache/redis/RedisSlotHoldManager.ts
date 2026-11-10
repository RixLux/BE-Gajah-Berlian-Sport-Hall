import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from './redis.service';
import { ISlotHoldManager } from '../../../core/application/ports/ISlotHoldManager';

@Injectable()
export class RedisSlotHoldManager implements ISlotHoldManager {
  private readonly logger = new Logger(RedisSlotHoldManager.name);
  private inMemoryFallback: Map<string, { bookingId: string; expiresAt: number }> = new Map();

  constructor(private readonly redisService: RedisService) {}

  private getSlotKey(courtId: string, date: string, hour: number): string {
    return `hold:court:${courtId}:${date}:${hour}`;
  }

  async holdSlots(
    courtId: string,
    date: string,
    startHour: number,
    duration: number,
    bookingId: string,
    ttlSeconds = 900, // 15 mins default
  ): Promise<boolean> {
    try {
      const client = this.redisService.getClient();
      if (!client || client.status !== 'ready') {
        const expiresAt = Date.now() + ttlSeconds * 1000;
        for (let i = 0; i < duration; i++) {
          this.inMemoryFallback.set(this.getSlotKey(courtId, date, startHour + i), {
            bookingId,
            expiresAt,
          });
        }
        return true;
      }

      const pipeline = client.pipeline();
      for (let i = 0; i < duration; i++) {
        const key = this.getSlotKey(courtId, date, startHour + i);
        pipeline.set(key, bookingId, 'EX', ttlSeconds);
      }
      await pipeline.exec();
      return true;
    } catch (error: any) {
      this.logger.warn(`Failed to set Redis slot hold: ${error.message}`);
      return true;
    }
  }

  async releaseHold(courtId: string, date: string, startHour: number, duration: number): Promise<void> {
    try {
      for (let i = 0; i < duration; i++) {
        const key = this.getSlotKey(courtId, date, startHour + i);
        this.inMemoryFallback.delete(key);
      }

      const client = this.redisService.getClient();
      if (!client || client.status !== 'ready') {
        return;
      }

      const pipeline = client.pipeline();
      for (let i = 0; i < duration; i++) {
        const key = this.getSlotKey(courtId, date, startHour + i);
        pipeline.del(key);
      }
      await pipeline.exec();
    } catch (error: any) {
      this.logger.warn(`Failed to release Redis slot hold: ${error.message}`);
    }
  }

  async isAnySlotHeld(courtId: string, date: string, startHour: number, duration: number): Promise<boolean> {
    try {
      // Check fallback map first
      const now = Date.now();
      for (let i = 0; i < duration; i++) {
        const key = this.getSlotKey(courtId, date, startHour + i);
        const entry = this.inMemoryFallback.get(key);
        if (entry && entry.expiresAt > now) {
          return true;
        }
      }

      const client = this.redisService.getClient();
      if (!client || client.status !== 'ready') {
        return false;
      }

      const keys: string[] = [];
      for (let i = 0; i < duration; i++) {
        keys.push(this.getSlotKey(courtId, date, startHour + i));
      }

      const values = await client.mget(...keys);
      return values.some((val) => val !== null);
    } catch (error: any) {
      this.logger.warn(`Failed to check Redis slot hold: ${error.message}`);
      return false;
    }
  }

  async getHeldHoursForCourtAndDate(courtId: string, date: string): Promise<number[]> {
    try {
      const heldHours: number[] = [];
      const now = Date.now();
      const prefix = `hold:court:${courtId}:${date}:`;

      // Check fallback
      for (const [key, entry] of this.inMemoryFallback.entries()) {
        if (key.startsWith(prefix) && entry.expiresAt > now) {
          heldHours.push(Number(key.replace(prefix, '')));
        }
      }

      const client = this.redisService.getClient();
      if (!client || client.status !== 'ready') {
        return heldHours;
      }

      const keys = await client.keys(`${prefix}*`);
      for (const key of keys) {
        const hour = Number(key.replace(prefix, ''));
        if (!heldHours.includes(hour)) {
          heldHours.push(hour);
        }
      }

      return heldHours;
    } catch (error: any) {
      this.logger.warn(`Failed to get held hours from Redis: ${error.message}`);
      return [];
    }
  }
}
