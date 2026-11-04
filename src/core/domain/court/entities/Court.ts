import { Entity } from '../../common/Entity';
import { InvalidHourlyRateException } from '../exceptions/CourtExceptions';

export interface CourtProps {
  venueId: string;
  name: string;
  courtNumber: number;
  surfaceType: string;
  baseHourlyRate: number;
  isActive: boolean;
}

export class Court extends Entity<CourtProps> {
  private constructor(id: string, props: CourtProps, createdAt?: Date, updatedAt?: Date) {
    super(id, props, createdAt, updatedAt);
  }

  public static create(
    id: string,
    venueId: string,
    name: string,
    courtNumber: number,
    surfaceType: string,
    baseHourlyRate: number,
    isActive = true,
    createdAt?: Date,
    updatedAt?: Date,
  ): Court {
    if (!venueId || venueId.trim().length === 0) {
      throw new Error('Court must belong to a venue');
    }
    if (!name || name.trim().length === 0) {
      throw new Error('Court name cannot be empty');
    }
    if (!Number.isInteger(courtNumber) || courtNumber <= 0) {
      throw new Error('Court number must be a positive integer');
    }
    if (!Number.isInteger(baseHourlyRate) || baseHourlyRate <= 0) {
      throw new InvalidHourlyRateException(baseHourlyRate);
    }

    return new Court(
      id,
      {
        venueId,
        name: name.trim(),
        courtNumber,
        surfaceType: surfaceType || 'Vinyl Badminton Mat',
        baseHourlyRate,
        isActive,
      },
      createdAt,
      updatedAt,
    );
  }

  get venueId(): string {
    return this._props.venueId;
  }

  get name(): string {
    return this._props.name;
  }

  get courtNumber(): number {
    return this._props.courtNumber;
  }

  get surfaceType(): string {
    return this._props.surfaceType;
  }

  get baseHourlyRate(): number {
    return this._props.baseHourlyRate;
  }

  get isActive(): boolean {
    return this._props.isActive;
  }

  public updateHourlyRate(newRate: number): void {
    if (!Number.isInteger(newRate) || newRate <= 0) {
      throw new InvalidHourlyRateException(newRate);
    }
    this._props.baseHourlyRate = newRate;
    this._updatedAt = new Date();
  }

  public deactivate(): void {
    this._props.isActive = false;
    this._updatedAt = new Date();
  }

  public activate(): void {
    this._props.isActive = true;
    this._updatedAt = new Date();
  }
}
