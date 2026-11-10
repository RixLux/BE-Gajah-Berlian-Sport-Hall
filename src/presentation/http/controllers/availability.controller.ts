import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ICourtRepository, COURT_REPOSITORY } from '../../../core/domain/court/ports/ICourtRepository';
import { IVenueRepository, VENUE_REPOSITORY } from '../../../core/domain/court/ports/IVenueRepository';
import { IBookingRepository, BOOKING_REPOSITORY } from '../../../core/domain/booking/ports/IBookingRepository';
import { ISlotHoldManager, SLOT_HOLD_MANAGER } from '../../../core/application/ports/ISlotHoldManager';
import { IMaintenanceRepository, MAINTENANCE_REPOSITORY } from '../../../core/application/ports/IMaintenanceRepository';
import { CheckAvailabilityQuery } from '../../../core/application/availability/CheckAvailabilityQuery';
import { CheckAvailabilityQueryDto } from '../dtos/AvailabilityRequests';

@ApiTags('Availability')
@Controller('availability')
export class AvailabilityController {
  private readonly checkAvailabilityQuery: CheckAvailabilityQuery;

  constructor(
    @Inject(COURT_REPOSITORY)
    private readonly courtRepository: ICourtRepository,
    @Inject(VENUE_REPOSITORY)
    private readonly venueRepository: IVenueRepository,
    @Inject(BOOKING_REPOSITORY)
    private readonly bookingRepository: IBookingRepository,
    @Inject(SLOT_HOLD_MANAGER)
    private readonly slotHoldManager: ISlotHoldManager,
    @Inject(MAINTENANCE_REPOSITORY)
    private readonly maintenanceRepository: IMaintenanceRepository,
  ) {
    this.checkAvailabilityQuery = new CheckAvailabilityQuery(
      this.courtRepository,
      this.venueRepository,
      this.bookingRepository,
      this.slotHoldManager,
      this.maintenanceRepository,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Query hourly availability matrix for a court on a date with specified duration' })
  @ApiResponse({ status: 200, description: 'Availability matrix returned' })
  async checkAvailability(@Query() query: CheckAvailabilityQueryDto) {
    return this.checkAvailabilityQuery.execute(query);
  }
}
