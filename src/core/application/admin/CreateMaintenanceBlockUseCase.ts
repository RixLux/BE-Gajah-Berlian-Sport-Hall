import { IMaintenanceRepository, MaintenanceBlockRecord } from '../ports/IMaintenanceRepository';
import { ICourtRepository } from '../../domain/court/ports/ICourtRepository';
import { DomainException } from '../../domain/common/DomainException';

export interface CreateMaintenanceBlockCommand {
  courtId: string;
  date: string; // YYYY-MM-DD
  startHour: number;
  endHour: number;
  reason: string;
}

export class CreateMaintenanceBlockUseCase {
  constructor(
    private readonly maintenanceRepository: IMaintenanceRepository,
    private readonly courtRepository: ICourtRepository,
    private readonly idGenerator: () => string,
  ) {}

  async execute(command: CreateMaintenanceBlockCommand): Promise<MaintenanceBlockRecord> {
    const court = await this.courtRepository.findById(command.courtId);
    if (!court) {
      throw new DomainException(`Court "${command.courtId}" not found.`, 'COURT_NOT_FOUND');
    }

    if (command.startHour >= command.endHour) {
      throw new DomainException('Start hour must be strictly before end hour.', 'INVALID_TIME_RANGE');
    }

    const [year, month, day] = command.date.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));

    const record: MaintenanceBlockRecord = {
      id: this.idGenerator(),
      courtId: court.id,
      date,
      startHour: command.startHour,
      endHour: command.endHour,
      reason: command.reason || 'Routine Maintenance',
      createdAt: new Date(),
    };

    await this.maintenanceRepository.save(record);
    return record;
  }
}
