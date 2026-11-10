import { IMaintenanceRepository } from '../ports/IMaintenanceRepository';

export class DeleteMaintenanceBlockUseCase {
  constructor(private readonly maintenanceRepository: IMaintenanceRepository) {}

  async execute(id: string): Promise<void> {
    await this.maintenanceRepository.delete(id);
  }
}
