import { IsInt, IsNotEmpty, IsString, Matches, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class CreateMaintenanceRequestDto {
  @ApiProperty({ description: 'Court UUID' })
  @IsString()
  @IsNotEmpty()
  courtId!: string;

  @ApiProperty({ example: '2026-11-04', description: 'Date in YYYY-MM-DD format' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be formatted as YYYY-MM-DD' })
  date!: string;

  @ApiProperty({ example: 18, minimum: 0, maximum: 23, description: 'Start hour' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(23)
  startHour!: number;

  @ApiProperty({ example: 20, minimum: 1, maximum: 24, description: 'End hour' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  endHour!: number;

  @ApiProperty({ example: 'Pembersihan karpet lapangan', description: 'Reason for maintenance' })
  @IsString()
  @IsNotEmpty()
  reason!: string;
}
