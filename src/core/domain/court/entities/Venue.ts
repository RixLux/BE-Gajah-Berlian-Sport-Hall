import { Entity } from '../../common/Entity';
import { Coordinates } from '../value-objects/Coordinates';
import { OperationalHours } from '../value-objects/OperationalHours';

export interface VenueProps {
  name: string;
  slug: string;
  description?: string | null;
  address: string;
  coordinates: Coordinates;
  operationalHours: OperationalHours;
  isActive: boolean;
}

export class Venue extends Entity<VenueProps> {
  private constructor(id: string, props: VenueProps, createdAt?: Date, updatedAt?: Date) {
    super(id, props, createdAt, updatedAt);
  }

  public static create(
    id: string,
    name: string,
    slug: string,
    address: string,
    coordinates: Coordinates,
    operationalHours: OperationalHours,
    description?: string | null,
    isActive = true,
    createdAt?: Date,
    updatedAt?: Date,
  ): Venue {
    if (!name || name.trim().length === 0) {
      throw new Error('Venue name cannot be empty');
    }
    if (!slug || slug.trim().length === 0) {
      throw new Error('Venue slug cannot be empty');
    }
    if (!address || address.trim().length === 0) {
      throw new Error('Venue address cannot be empty');
    }

    return new Venue(
      id,
      {
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        address: address.trim(),
        coordinates,
        operationalHours,
        description: description ? description.trim() : null,
        isActive,
      },
      createdAt,
      updatedAt,
    );
  }

  get name(): string {
    return this._props.name;
  }

  get slug(): string {
    return this._props.slug;
  }

  get description(): string | null | undefined {
    return this._props.description;
  }

  get address(): string {
    return this._props.address;
  }

  get coordinates(): Coordinates {
    return this._props.coordinates;
  }

  get operationalHours(): OperationalHours {
    return this._props.operationalHours;
  }

  get isActive(): boolean {
    return this._props.isActive;
  }

  public activate(): void {
    this._props.isActive = true;
    this._updatedAt = new Date();
  }

  public deactivate(): void {
    this._props.isActive = false;
    this._updatedAt = new Date();
  }
}
