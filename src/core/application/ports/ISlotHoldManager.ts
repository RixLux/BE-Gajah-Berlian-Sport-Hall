export const SLOT_HOLD_MANAGER = Symbol('SLOT_HOLD_MANAGER');

export interface ISlotHoldManager {
  holdSlots(
    courtId: string,
    date: string,
    startHour: number,
    duration: number,
    bookingId: string,
    ttlSeconds: number,
  ): Promise<boolean>;

  releaseHold(courtId: string, date: string, startHour: number, duration: number): Promise<void>;

  isAnySlotHeld(courtId: string, date: string, startHour: number, duration: number): Promise<boolean>;

  getHeldHoursForCourtAndDate(courtId: string, date: string): Promise<number[]>;
}
