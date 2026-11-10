import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { IWebhookLogRepository } from '../../../core/application/ports/IWebhookLogRepository';

@Injectable()
export class PrismaWebhookLogRepository implements IWebhookLogRepository {
  constructor(private readonly prisma: PrismaService) {}

  async exists(eventId: string): Promise<boolean> {
    const count = await this.prisma.webhookEventLog.count({
      where: { eventId },
    });
    return count > 0;
  }

  async record(eventId: string, provider: string, payload: Record<string, any>): Promise<void> {
    await this.prisma.webhookEventLog.create({
      data: {
        eventId,
        provider,
        payload,
      },
    });
  }
}
