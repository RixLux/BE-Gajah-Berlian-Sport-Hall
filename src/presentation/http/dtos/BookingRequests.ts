import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBookingRequestDto {
  @ApiProperty({ description: 'Target court UUID' })
  @IsString()
  @IsNotEmpty()
  courtId!: string;

  @ApiProperty({ example: '2026-11-04', description: 'Booking date in YYYY-MM-DD' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be formatted as YYYY-MM-DD' })
  date!: string;

  @ApiProperty({ example: 9, minimum: 0, maximum: 23, description: 'Start hour (0-23)' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(23)
  startHour!: number;

  @ApiProperty({ example: 2, minimum: 1, maximum: 4, description: 'Duration in hours (1-4)' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(4)
  duration!: number;

  @ApiPropertyOptional({ example: 'Turnamen komunitas', description: 'Optional customer notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: 'Client-generated idempotency key' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class CancelBookingRequestDto {
  @ApiPropertyOptional({ example: 'Jadwal bertabrakan', description: 'Reason for cancellation' })
  @IsOptional()
  @IsString()
  reason?: string;
}
