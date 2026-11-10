import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { PrismaService } from '../../../infrastructure/database/prisma/prisma.service';
import { RedisService } from '../../../infrastructure/cache/redis/redis.service';
import { Response } from 'express';

describe('HealthController', () => {
  let controller: HealthController;
  let mockPrisma: any;
  let mockRedis: any;

  beforeEach(async () => {
    mockPrisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ 1: 1 }]),
    };
    mockRedis = {
      getClient: jest.fn().mockReturnValue({
        status: 'ready',
        ping: jest.fn().mockResolvedValue('PONG'),
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RedisService, useValue: mockRedis },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('should return healthy status when database and redis are UP', async () => {
    const mockRes = {
      status: jest.fn().mockReturnThis(),
    } as unknown as Response;

    const result = await controller.checkHealth(mockRes);

    expect(result.status).toBe('healthy');
    expect(result.checks.database).toBe('UP');
    expect(result.checks.redis).toBe('UP');
    expect(mockRes.status).not.toHaveBeenCalled();
  });

  it('should return unhealthy status when database query fails', async () => {
    mockPrisma.$queryRaw = jest.fn().mockRejectedValue(new Error('Connection lost'));

    const mockRes = {
      status: jest.fn().mockReturnThis(),
    } as unknown as Response;

    const result = await controller.checkHealth(mockRes);

    expect(result.status).toBe('unhealthy');
    expect(result.checks.database).toBe('DOWN');
    expect(mockRes.status).toHaveBeenCalledWith(503);
  });

  it('should fallback gracefully when redis is not connected', async () => {
    mockRedis.getClient = jest.fn().mockReturnValue(null);

    const mockRes = {
      status: jest.fn().mockReturnThis(),
    } as unknown as Response;

    const result = await controller.checkHealth(mockRes);

    expect(result.status).toBe('healthy');
    expect(result.checks.database).toBe('UP');
    expect(result.checks.redis).toBe('FALLBACK_MEMORY');
  });
});
