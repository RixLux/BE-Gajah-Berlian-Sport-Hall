import { IMaintenanceRepository } from '../ports/IMaintenanceRepository';
import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';

export interface MaintenanceScheduleItemDto {
  id: string;
  courtId: string;
  courtName?: string;
  date: string;
  startHour: number;
  endHour: number;
  reason: string;
  createdAt: string;
}

export class GetMaintenanceBlocksQuery {
  constructor(
    private readonly maintenanceRepository: IMaintenanceRepository,
    private readonly courtRepository: ICourtRepository,
  ) {}

  async execute(): Promise<MaintenanceScheduleItemDto[]> {
    const records = this.maintenanceRepository.findAll
      ? await this.maintenanceRepository.findAll()
      : [];
    const courts = await this.courtRepository.findAll();
    const courtMap = new Map(courts.map((c) => [c.id, c.name]));

    return records.map((r) => {
      const year = r.date.getUTCFullYear();
      const month = String(r.date.getUTCMonth() + 1).padStart(2, '0');
      const day = String(r.date.getUTCDate()).padStart(2, '0');
      return {
        id: r.id,
        courtId: r.courtId,
        courtName: courtMap.get(r.courtId),
        date: `${year}-${month}-${day}`,
        startHour: r.startHour,
        endHour: r.endHour,
        reason: r.reason,
        createdAt: r.createdAt.toISOString(),
      };
    });
  }
}
