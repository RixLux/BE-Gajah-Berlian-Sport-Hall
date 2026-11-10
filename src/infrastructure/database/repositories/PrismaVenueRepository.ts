import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { IVenueRepository } from '../../../core/domain/court/ports/IVenueRepository';
import { Venue } from '../../../core/domain/court/entities/Venue';
import { Coordinates } from '../../../core/domain/court/value-objects/Coordinates';
import { OperationalHours } from '../../../core/domain/court/value-objects/OperationalHours';
import { Venue as PrismaVenue } from '@prisma/client';

@Injectable()
export class PrismaVenueRepository implements IVenueRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(prismaVenue: PrismaVenue): Venue {
    return Venue.create(
      prismaVenue.id,
      prismaVenue.name,
      prismaVenue.slug,
      prismaVenue.address,
      Coordinates.create(prismaVenue.latitude, prismaVenue.longitude),
      OperationalHours.create(prismaVenue.openingHour, prismaVenue.closingHour),
      prismaVenue.description,
      prismaVenue.isActive,
      prismaVenue.createdAt,
      prismaVenue.updatedAt,
    );
  }

  async findById(id: string): Promise<Venue | null> {
    const venue = await this.prisma.venue.findUnique({ where: { id } });
    return venue ? this.toDomain(venue) : null;
  }

  async findBySlug(slug: string): Promise<Venue | null> {
    const venue = await this.prisma.venue.findUnique({
      where: { slug: slug.toLowerCase() },
    });
    return venue ? this.toDomain(venue) : null;
  }

  async findAllActive(): Promise<Venue[]> {
    const venues = await this.prisma.venue.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
    return venues.map((v) => this.toDomain(v));
  }

  async save(venue: Venue): Promise<void> {
    await this.prisma.venue.upsert({
      where: { id: venue.id },
      create: {
        id: venue.id,
        name: venue.name,
        slug: venue.slug,
        description: venue.description,
        address: venue.address,
        latitude: venue.coordinates.latitude,
        longitude: venue.coordinates.longitude,
        openingHour: venue.operationalHours.openingHour,
        closingHour: venue.operationalHours.closingHour,
        isActive: venue.isActive,
        createdAt: venue.createdAt,
        updatedAt: venue.updatedAt,
      },
      update: {
        name: venue.name,
        slug: venue.slug,
        description: venue.description,
        address: venue.address,
        latitude: venue.coordinates.latitude,
        longitude: venue.coordinates.longitude,
        openingHour: venue.operationalHours.openingHour,
        closingHour: venue.operationalHours.closingHour,
        isActive: venue.isActive,
        updatedAt: venue.updatedAt,
      },
    });
  }
}
