import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';

export interface CourtDto {
  id: string;
  venueId: string;
  name: string;
  courtNumber: number;
  surfaceType: string;
  baseHourlyRate: number;
  isActive: boolean;
}

export class GetCourtsQuery {
  constructor(private readonly courtRepository: ICourtRepository) {}

  async execute(venueId?: string): Promise<CourtDto[]> {
    const courts = venueId
      ? await this.courtRepository.findByVenueId(venueId)
      : await this.courtRepository.findAll();

    return courts.map((c) => ({
      id: c.id,
      venueId: c.venueId,
      name: c.name,
      courtNumber: c.courtNumber,
      surfaceType: c.surfaceType,
      baseHourlyRate: c.baseHourlyRate,
      isActive: c.isActive,
    }));
  }
}
