import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { PrismaService } from '../../../infrastructure/database/prisma/prisma.service';
import { RedisService } from '../../../infrastructure/cache/redis/redis.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Health check endpoint reporting database and cache status' })
  @ApiResponse({ status: 200, description: 'Service is healthy' })
  @ApiResponse({ status: 503, description: 'Service is degraded or unhealthy' })
  async checkHealth(@Res({ passthrough: true }) res: Response) {
    const checks: Record<string, string> = {
      database: 'DOWN',
      redis: 'DOWN',
    };

    // Database check
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = 'UP';
    } catch {
      checks.database = 'DOWN';
    }

    // Redis check
    try {
      const client = this.redis.getClient();
      if (client && client.status === 'ready') {
        const pingResult = await client.ping();
        checks.redis = pingResult === 'PONG' ? 'UP' : 'DOWN';
      } else {
        checks.redis = 'FALLBACK_MEMORY';
      }
    } catch {
      checks.redis = 'DOWN';
    }

    const isHealthy = checks.database === 'UP';
    if (!isHealthy) {
      res.status(HttpStatus.SERVICE_UNAVAILABLE);
    }

    return {
      status: isHealthy ? 'healthy' : 'unhealthy',
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      checks,
    };
  }
}
