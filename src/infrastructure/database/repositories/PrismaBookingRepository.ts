import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { IBookingRepository } from '../../../core/domain/booking/ports/IBookingRepository';
import { Booking } from '../../../core/domain/booking/entities/Booking';
import { BookingCode } from '../../../core/domain/booking/value-objects/BookingCode';
import { TimeSlot } from '../../../core/domain/booking/value-objects/TimeSlot';
import { BookingPrice } from '../../../core/domain/booking/value-objects/BookingPrice';
import { BookingStatus } from '../../../core/domain/booking/entities/BookingStatus';
import { Booking as PrismaBooking } from '@prisma/client';

@Injectable()
export class PrismaBookingRepository implements IBookingRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(prismaBooking: PrismaBooking): Booking {
    const bookingCode = BookingCode.create(prismaBooking.bookingCode);
    const timeSlot = TimeSlot.reconstruct(
      prismaBooking.bookingDate,
      prismaBooking.startHour,
      prismaBooking.duration,
      prismaBooking.endHour,
      prismaBooking.startDateTime,
      prismaBooking.endDateTime,
    );
    const price = BookingPrice.calculate(
      prismaBooking.hourlyRate,
      prismaBooking.duration,
      prismaBooking.serviceFee,
    );

    return Booking.reconstruct(
      prismaBooking.id,
      {
        bookingCode,
        userId: prismaBooking.userId,
        courtId: prismaBooking.courtId,
        timeSlot,
        price,
        status: prismaBooking.status as BookingStatus,
        idempotencyKey: prismaBooking.idempotencyKey,
        expiresAt: prismaBooking.expiresAt,
        notes: prismaBooking.notes,
      },
      prismaBooking.createdAt,
      prismaBooking.updatedAt,
    );
  }

  async findById(id: string): Promise<Booking | null> {
    const booking = await this.prisma.booking.findUnique({ where: { id } });
    return booking ? this.toDomain(booking) : null;
  }

  async findByCode(code: string): Promise<Booking | null> {
    const booking = await this.prisma.booking.findUnique({
      where: { bookingCode: code },
    });
    return booking ? this.toDomain(booking) : null;
  }

  async findByCourtAndDate(courtId: string, date: Date): Promise<Booking[]> {
    // date in Prisma is @db.Date, matching by day
    const startOfDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0));
    const endOfDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));

    const bookings = await this.prisma.booking.findMany({
      where: {
        courtId,
        bookingDate: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      orderBy: { startHour: 'asc' },
    });

    return bookings.map((b) => this.toDomain(b));
  }

  async findByUserId(userId: string): Promise<Booking[]> {
    const bookings = await this.prisma.booking.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return bookings.map((b) => this.toDomain(b));
  }

  async findExpiredPendingBookings(cutoffTime: Date): Promise<Booking[]> {
    const bookings = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.PENDING_PAYMENT,
        expiresAt: {
          lt: cutoffTime,
        },
      },
    });
    return bookings.map((b) => this.toDomain(b));
  }

  async findAll(limit = 100, offset = 0): Promise<Booking[]> {
    const bookings = await this.prisma.booking.findMany({
      take: limit,
      skip: offset,
      orderBy: { createdAt: 'desc' },
    });
    return bookings.map((b) => this.toDomain(b));
  }

  async save(booking: Booking): Promise<void> {
    await this.prisma.booking.upsert({
      where: { id: booking.id },
      create: {
        id: booking.id,
        bookingCode: booking.bookingCode.value,
        userId: booking.userId,
        courtId: booking.courtId,
        bookingDate: booking.timeSlot.bookingDate,
        startHour: booking.timeSlot.startHour,
        duration: booking.timeSlot.duration.hours,
        endHour: booking.timeSlot.endHour,
        startDateTime: booking.timeSlot.startDateTime,
        endDateTime: booking.timeSlot.endDateTime,
        hourlyRate: booking.price.hourlyRate,
        serviceFee: booking.price.serviceFee,
        totalAmount: booking.price.totalAmount,
        status: booking.status,
        idempotencyKey: booking.idempotencyKey,
        expiresAt: booking.expiresAt,
        notes: booking.notes,
        createdAt: booking.createdAt,
        updatedAt: booking.updatedAt,
      },
      update: {
        status: booking.status,
        notes: booking.notes,
        updatedAt: booking.updatedAt,
      },
    });
  }

  async count(): Promise<number> {
    return this.prisma.booking.count();
  }
}
