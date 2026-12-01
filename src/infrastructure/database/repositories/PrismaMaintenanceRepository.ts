import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  IMaintenanceRepository,
  MaintenanceBlockRecord,
} from '../../../core/application/ports/IMaintenanceRepository';

@Injectable()
export class PrismaMaintenanceRepository implements IMaintenanceRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByCourtAndDate(courtId: string, date: Date): Promise<MaintenanceBlockRecord[]> {
    const startOfDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0));
    const endOfDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));

    const records = await this.prisma.maintenanceBlock.findMany({
      where: {
        courtId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      orderBy: { startHour: 'asc' },
    });

    return records.map((r) => ({
      id: r.id,
      courtId: r.courtId,
      date: r.date,
      startHour: r.startHour,
      endHour: r.endHour,
      reason: r.reason,
      createdAt: r.createdAt,
    }));
  }

  async findAll(): Promise<MaintenanceBlockRecord[]> {
    const records = await this.prisma.maintenanceBlock.findMany({
      orderBy: [{ date: 'asc' }, { startHour: 'asc' }],
    });

    return records.map((r) => ({
      id: r.id,
      courtId: r.courtId,
      date: r.date,
      startHour: r.startHour,
      endHour: r.endHour,
      reason: r.reason,
      createdAt: r.createdAt,
    }));
  }

  async save(record: MaintenanceBlockRecord): Promise<void> {
    await this.prisma.maintenanceBlock.upsert({
      where: { id: record.id },
      create: {
        id: record.id,
        courtId: record.courtId,
        date: record.date,
        startHour: record.startHour,
        endHour: record.endHour,
        reason: record.reason,
        createdAt: record.createdAt,
      },
      update: {
        startHour: record.startHour,
        endHour: record.endHour,
        reason: record.reason,
      },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.maintenanceBlock.delete({ where: { id } });
  }
}
