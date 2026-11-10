import {
  Body,
  Controller,
  Delete,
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
import { IMaintenanceRepository, MAINTENANCE_REPOSITORY } from '../../../core/application/ports/IMaintenanceRepository';
import { GetAdminDashboardStatsQuery } from '../../../core/application/admin/GetAdminDashboardStatsQuery';
import { CreateMaintenanceBlockUseCase } from '../../../core/application/admin/CreateMaintenanceBlockUseCase';
import { DeleteMaintenanceBlockUseCase } from '../../../core/application/admin/DeleteMaintenanceBlockUseCase';
import { CreateMaintenanceRequestDto } from '../dtos/AdminRequests';
import { JwtAuthGuard } from '../guards/JwtAuthGuard';
import { RolesGuard } from '../guards/RolesGuard';
import { Roles } from '../common/Roles.decorator';
import { Role } from '../../../core/domain/user/entities/Role';
import * as crypto from 'crypto';

@ApiTags('Admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ApiBearerAuth()
export class AdminController {
  private readonly getStatsQuery: GetAdminDashboardStatsQuery;
  private readonly createMaintenanceUseCase: CreateMaintenanceBlockUseCase;
  private readonly deleteMaintenanceUseCase: DeleteMaintenanceBlockUseCase;

  constructor(
    @Inject(BOOKING_REPOSITORY)
    private readonly bookingRepository: IBookingRepository,
    @Inject(COURT_REPOSITORY)
    private readonly courtRepository: ICourtRepository,
    @Inject(MAINTENANCE_REPOSITORY)
    private readonly maintenanceRepository: IMaintenanceRepository,
  ) {
    this.getStatsQuery = new GetAdminDashboardStatsQuery(
      this.bookingRepository,
      this.courtRepository,
    );
    this.createMaintenanceUseCase = new CreateMaintenanceBlockUseCase(
      this.maintenanceRepository,
      this.courtRepository,
      () => crypto.randomUUID(),
    );
    this.deleteMaintenanceUseCase = new DeleteMaintenanceBlockUseCase(
      this.maintenanceRepository,
    );
  }

  @Get('dashboard/metrics')
  @ApiOperation({ summary: 'Retrieve high-level business metrics for venue administration' })
  @ApiResponse({ status: 200, description: 'Metrics summary returned' })
  async getMetrics() {
    return this.getStatsQuery.execute();
  }

  @Post('schedules/maintenance')
  @ApiOperation({ summary: 'Block court time slots for scheduled maintenance' })
  @ApiResponse({ status: 201, description: 'Maintenance block created' })
  async createMaintenance(@Body() dto: CreateMaintenanceRequestDto) {
    return this.createMaintenanceUseCase.execute(dto);
  }

  @Delete('schedules/maintenance/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a scheduled court maintenance block' })
  @ApiResponse({ status: 204, description: 'Maintenance block deleted' })
  async deleteMaintenance(@Param('id') id: string) {
    await this.deleteMaintenanceUseCase.execute(id);
  }
}
