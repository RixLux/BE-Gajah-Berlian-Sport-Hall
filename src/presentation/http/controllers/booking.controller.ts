import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IBookingRepository, BOOKING_REPOSITORY } from '../../../core/domain/booking/ports/IBookingRepository';
import { ICourtRepository, COURT_REPOSITORY } from '../../../core/domain/court/ports/ICourtRepository';
import { IVenueRepository, VENUE_REPOSITORY } from '../../../core/domain/court/ports/IVenueRepository';
import { IPaymentRepository, PAYMENT_REPOSITORY } from '../../../core/domain/payment/ports/IPaymentRepository';
import { ILockManager, LOCK_MANAGER } from '../../../core/application/ports/ILockManager';
import { ISlotHoldManager, SLOT_HOLD_MANAGER } from '../../../core/application/ports/ISlotHoldManager';
import { IMaintenanceRepository, MAINTENANCE_REPOSITORY } from '../../../core/application/ports/IMaintenanceRepository';
import { IUserRepository, USER_REPOSITORY } from '../../../core/domain/user/ports/IUserRepository';
import { CreateBookingReservationUseCase } from '../../../core/application/booking/commands/CreateBookingReservationUseCase';
import { GetBookingByCodeQuery } from '../../../core/application/booking/queries/GetBookingByCodeQuery';
import { GetCustomerBookingsQuery } from '../../../core/application/booking/queries/GetCustomerBookingsQuery';
import { CancelBookingUseCase } from '../../../core/application/booking/commands/CancelBookingUseCase';
import { CreateBookingRequestDto, CancelBookingRequestDto } from '../dtos/BookingRequests';
import { JwtAuthGuard } from '../guards/JwtAuthGuard';
import { OptionalJwtAuthGuard } from '../guards/OptionalJwtAuthGuard';
import { CurrentUser } from '../common/CurrentUser.decorator';
import { TokenPayload } from '../../../core/application/ports/ITokenService';
import { Email } from '../../../core/domain/user/value-objects/Email';
import { User } from '../../../core/domain/user/entities/User';
import { Role } from '../../../core/domain/user/entities/Role';
import * as crypto from 'crypto';

@ApiTags('Bookings')
@Controller('bookings')
export class BookingController {
  private readonly createBookingUseCase: CreateBookingReservationUseCase;
  private readonly getBookingByCodeQuery: GetBookingByCodeQuery;
  private readonly getCustomerBookingsQuery: GetCustomerBookingsQuery;
  private readonly cancelBookingUseCase: CancelBookingUseCase;

  constructor(
    @Inject(BOOKING_REPOSITORY)
    private readonly bookingRepository: IBookingRepository,
    @Inject(COURT_REPOSITORY)
    private readonly courtRepository: ICourtRepository,
    @Inject(VENUE_REPOSITORY)
    private readonly venueRepository: IVenueRepository,
    @Inject(LOCK_MANAGER)
    private readonly lockManager: ILockManager,
    @Inject(SLOT_HOLD_MANAGER)
    private readonly slotHoldManager: ISlotHoldManager,
    @Inject(MAINTENANCE_REPOSITORY)
    private readonly maintenanceRepository: IMaintenanceRepository,
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
  ) {
    this.createBookingUseCase = new CreateBookingReservationUseCase(
      this.bookingRepository,
      this.courtRepository,
      this.venueRepository,
      this.lockManager,
      this.slotHoldManager,
      this.maintenanceRepository,
      () => crypto.randomUUID(),
    );
    this.getBookingByCodeQuery = new GetBookingByCodeQuery(
      this.bookingRepository,
      this.courtRepository,
      this.paymentRepository,
    );
    this.getCustomerBookingsQuery = new GetCustomerBookingsQuery(
      this.bookingRepository,
      this.courtRepository,
    );
    this.cancelBookingUseCase = new CancelBookingUseCase(
      this.bookingRepository,
      this.slotHoldManager,
    );
  }

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create atomic pending booking reservation' })
  @ApiResponse({ status: 201, description: 'Pending booking created with 15-minute hold' })
  async createBooking(
    @Body() dto: CreateBookingRequestDto,
    @CurrentUser() currentUser?: TokenPayload,
  ) {
    let userId = currentUser?.sub;

    // If guest booking without token, create or associate customer
    if (!userId) {
      const guestEmail = 'guest@gajahberlian.com';
      let guestUser = await this.userRepository.findByEmail(guestEmail);
      if (!guestUser) {
        guestUser = User.create(
          crypto.randomUUID(),
          Email.create(guestEmail),
          'guest_no_login',
          'Tamu Pengunjung',
          Role.CUSTOMER,
        );
        await this.userRepository.save(guestUser);
      }
      userId = guestUser.id;
    }

    return this.createBookingUseCase.execute({
      courtId: dto.courtId,
      userId,
      date: dto.date,
      startHour: dto.startHour,
      duration: dto.duration,
      notes: dto.notes,
      idempotencyKey: dto.idempotencyKey,
    });
  }

  @Get(':bookingCode')
  @ApiOperation({ summary: 'Retrieve booking receipt and payment state by code' })
  @ApiResponse({ status: 200, description: 'Booking details returned' })
  async getBooking(@Param('bookingCode') bookingCode: string) {
    return this.getBookingByCodeQuery.execute(bookingCode);
  }

  @Post(':bookingCode/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an unpaid booking reservation' })
  @ApiResponse({ status: 200, description: 'Booking cancelled and slot hold released' })
  async cancelBooking(
    @Param('bookingCode') bookingCode: string,
    @Body() dto: CancelBookingRequestDto,
    @CurrentUser() user: TokenPayload,
  ) {
    await this.cancelBookingUseCase.execute(bookingCode, user.sub, dto.reason);
    return { success: true, message: 'Booking has been cancelled.' };
  }
}
