import { Controller, Get, Inject, Param } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IVenueRepository, VENUE_REPOSITORY } from '../../../core/domain/court/ports/IVenueRepository';
import { DomainException } from '../../../core/domain/common/DomainException';

@ApiTags('Venues')
@Controller('venues')
export class VenuesController {
  constructor(
    @Inject(VENUE_REPOSITORY)
    private readonly venueRepository: IVenueRepository,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all active venues' })
  @ApiResponse({ status: 200, description: 'List of venues' })
  async listVenues() {
    const venues = await this.venueRepository.findAllActive();
    return venues.map((v) => ({
      id: v.id,
      name: v.name,
      slug: v.slug,
      description: v.description,
      address: v.address,
      latitude: v.coordinates.latitude,
      longitude: v.coordinates.longitude,
      openingHour: v.operationalHours.openingHour,
      closingHour: v.operationalHours.closingHour,
      isActive: v.isActive,
    }));
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get venue profile by slug' })
  @ApiResponse({ status: 200, description: 'Venue profile returned' })
  async getVenue(@Param('slug') slug: string) {
    const venue = await this.venueRepository.findBySlug(slug);
    if (!venue) {
      throw new DomainException(`Venue with slug "${slug}" not found.`, 'VENUE_NOT_FOUND');
    }
    return {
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
    };
  }
}
