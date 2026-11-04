import { Venue } from '../entities/Venue';

export const VENUE_REPOSITORY = Symbol('VENUE_REPOSITORY');

export interface IVenueRepository {
  findById(id: string): Promise<Venue | null>;
  findBySlug(slug: string): Promise<Venue | null>;
  findAllActive(): Promise<Venue[]>;
  save(venue: Venue): Promise<void>;
}
