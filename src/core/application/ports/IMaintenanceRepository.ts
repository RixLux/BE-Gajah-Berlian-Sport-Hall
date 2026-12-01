export const MAINTENANCE_REPOSITORY = Symbol('MAINTENANCE_REPOSITORY');

export interface MaintenanceBlockRecord {
  id: string;
  courtId: string;
  date: Date;
  startHour: number;
  endHour: number;
  reason: string;
  createdAt: Date;
}

export interface IMaintenanceRepository {
  findByCourtAndDate(courtId: string, date: Date): Promise<MaintenanceBlockRecord[]>;
  findAll?(): Promise<MaintenanceBlockRecord[]>;
  save(record: MaintenanceBlockRecord): Promise<void>;
  delete(id: string): Promise<void>;
}
