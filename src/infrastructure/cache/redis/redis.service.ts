import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client!: Redis;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const redisUrl = this.configService.get<string>('REDIS_URL');
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');

    const options = {
      lazyConnect: true,
      maxRetriesPerRequest: 3,
      retryStrategy: (times: number) => {
        if (times > 5) {
          this.logger.warn(`Redis connection retry limit reached (${times}).`);
          return null;
        }
        return Math.min(times * 100, 2000);
      },
    };

    if (redisUrl) {
      this.client = new Redis(redisUrl, options);
    } else {
      this.client = new Redis({
        host,
        port,
        password: password || undefined,
        ...options,
      });
    }

    const connectionTarget = redisUrl ? 'REDIS_URL' : `${host}:${port}`;
    this.client
      .connect()
      .then(() => {
        this.logger.log(`Connected to Redis via ${connectionTarget}`);
      })
      .catch((err) => {
        this.logger.warn(`Redis connection failed (${err.message}). Application will retry or operate in fallback mode.`);
      });
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
      this.logger.log('Redis client disconnected.');
    }
  }

  getClient(): Redis {
    return this.client;
  }
}
