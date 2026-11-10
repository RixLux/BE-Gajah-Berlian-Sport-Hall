import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ICourtRepository, COURT_REPOSITORY } from '../../../core/domain/court/ports/ICourtRepository';
import { GetCourtsQuery } from '../../../core/application/availability/GetCourtsQuery';

@ApiTags('Courts')
@Controller('courts')
export class CourtsController {
  private readonly getCourtsQuery: GetCourtsQuery;

  constructor(
    @Inject(COURT_REPOSITORY)
    private readonly courtRepository: ICourtRepository,
  ) {
    this.getCourtsQuery = new GetCourtsQuery(this.courtRepository);
  }

  @Get()
  @ApiOperation({ summary: 'List all active courts, optionally filtered by venueId' })
  @ApiQuery({ name: 'venueId', required: false, description: 'Optional venue UUID' })
  @ApiResponse({ status: 200, description: 'List of courts' })
  async listCourts(@Query('venueId') venueId?: string) {
    return this.getCourtsQuery.execute(venueId);
  }
}
