import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ICourtRepository } from '../../../core/domain/court/ports/ICourtRepository';
import { Court } from '../../../core/domain/court/entities/Court';
import { Court as PrismaCourt } from '@prisma/client';

@Injectable()
export class PrismaCourtRepository implements ICourtRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(prismaCourt: PrismaCourt): Court {
    return Court.create(
      prismaCourt.id,
      prismaCourt.venueId,
      prismaCourt.name,
      prismaCourt.courtNumber,
      prismaCourt.surfaceType,
      prismaCourt.baseHourlyRate,
      prismaCourt.isActive,
      prismaCourt.createdAt,
      prismaCourt.updatedAt,
    );
  }

  async findById(id: string): Promise<Court | null> {
    const court = await this.prisma.court.findUnique({ where: { id } });
    return court ? this.toDomain(court) : null;
  }

  async findByVenueId(venueId: string): Promise<Court[]> {
    const courts = await this.prisma.court.findMany({
      where: { venueId },
      orderBy: { courtNumber: 'asc' },
    });
    return courts.map((c) => this.toDomain(c));
  }

  async findAll(): Promise<Court[]> {
    const courts = await this.prisma.court.findMany({
      orderBy: { courtNumber: 'asc' },
    });
    return courts.map((c) => this.toDomain(c));
  }

  async save(court: Court): Promise<void> {
    await this.prisma.court.upsert({
      where: { id: court.id },
      create: {
        id: court.id,
        venueId: court.venueId,
        name: court.name,
        courtNumber: court.courtNumber,
        surfaceType: court.surfaceType,
        baseHourlyRate: court.baseHourlyRate,
        isActive: court.isActive,
        createdAt: court.createdAt,
        updatedAt: court.updatedAt,
      },
      update: {
        venueId: court.venueId,
        name: court.name,
        courtNumber: court.courtNumber,
        surfaceType: court.surfaceType,
        baseHourlyRate: court.baseHourlyRate,
        isActive: court.isActive,
        updatedAt: court.updatedAt,
      },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.court.delete({ where: { id } });
  }
}
