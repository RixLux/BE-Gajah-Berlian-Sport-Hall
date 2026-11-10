import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IBookingRepository, BOOKING_REPOSITORY } from '../../../core/domain/booking/ports/IBookingRepository';
import { ICourtRepository, COURT_REPOSITORY } from '../../../core/domain/court/ports/ICourtRepository';
import { GetCustomerBookingsQuery } from '../../../core/application/booking/queries/GetCustomerBookingsQuery';
import { JwtAuthGuard } from '../guards/JwtAuthGuard';
import { CurrentUser } from '../common/CurrentUser.decorator';
import { TokenPayload } from '../../../core/application/ports/ITokenService';

@ApiTags('Customer')
@Controller('me/bookings')
export class CustomerBookingsController {
  private readonly getCustomerBookingsQuery: GetCustomerBookingsQuery;

  constructor(
    @Inject(BOOKING_REPOSITORY)
    private readonly bookingRepository: IBookingRepository,
    @Inject(COURT_REPOSITORY)
    private readonly courtRepository: ICourtRepository,
  ) {
    this.getCustomerBookingsQuery = new GetCustomerBookingsQuery(
      this.bookingRepository,
      this.courtRepository,
    );
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Retrieve booking history for the authenticated customer' })
  @ApiResponse({ status: 200, description: 'List of customer bookings' })
  async getMyBookings(@CurrentUser() user: TokenPayload) {
    return this.getCustomerBookingsQuery.execute(user.sub);
  }
}
