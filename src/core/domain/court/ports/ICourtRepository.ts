import { Court } from '../entities/Court';

export const COURT_REPOSITORY = Symbol('COURT_REPOSITORY');

export interface ICourtRepository {
  findById(id: string): Promise<Court | null>;
  findByVenueId(venueId: string): Promise<Court[]>;
  findAll(): Promise<Court[]>;
  save(court: Court): Promise<void>;
  delete(id: string): Promise<void>;
}
