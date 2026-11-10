import { IsInt, IsNotEmpty, IsString, Matches, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class CheckAvailabilityQueryDto {
  @ApiProperty({ description: 'Court UUID' })
  @IsString()
  @IsNotEmpty()
  courtId!: string;

  @ApiProperty({ example: '2026-11-04', description: 'Date in YYYY-MM-DD format' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date must be formatted as YYYY-MM-DD' })
  date!: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 4, description: 'Duration in hours (1-4)' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(4)
  duration!: number;
}
