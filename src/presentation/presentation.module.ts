import { Module } from '@nestjs/common';
import { AuthController } from './http/controllers/auth.controller';
import { VenuesController } from './http/controllers/venues.controller';
import { CourtsController } from './http/controllers/courts.controller';
import { AvailabilityController } from './http/controllers/availability.controller';
import { BookingController } from './http/controllers/booking.controller';
import { CustomerBookingsController } from './http/controllers/customer-bookings.controller';
import { PaymentController } from './http/controllers/payment.controller';
import { MidtransWebhookController } from './webhooks/midtrans-webhook.controller';
import { AdminController } from './http/controllers/admin.controller';
import { HealthController } from './http/controllers/health.controller';
import { JwtAuthGuard } from './http/guards/JwtAuthGuard';
import { OptionalJwtAuthGuard } from './http/guards/OptionalJwtAuthGuard';
import { RolesGuard } from './http/guards/RolesGuard';

@Module({
  controllers: [
    HealthController,
    AuthController,
    VenuesController,
    CourtsController,
    AvailabilityController,
    BookingController,
    CustomerBookingsController,
    PaymentController,
    MidtransWebhookController,
    AdminController,
  ],
  providers: [JwtAuthGuard, OptionalJwtAuthGuard, RolesGuard],
  exports: [JwtAuthGuard, OptionalJwtAuthGuard, RolesGuard],
})
export class PresentationModule {}
