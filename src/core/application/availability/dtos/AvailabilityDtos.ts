export interface CheckAvailabilityRequestDto {
  courtId: string;
  date: string; // YYYY-MM-DD
  duration: number; // 1 to 4 hours
}

export type SlotUnavailableReason =
  | 'OCCUPIED'
  | 'HELD_PENDING'
  | 'MAINTENANCE'
  | 'EXCEEDS_CLOSING'
  | 'PAST_TIME';

export interface TimeSlotAvailabilityDto {
  startHour: number;
  endHour: number;
  timeLabel: string; // e.g. "08:00 - 10:00"
  isAvailable: boolean;
  price: number;
  reason: SlotUnavailableReason | null;
}

export interface CourtAvailabilityResponseDto {
  courtId: string;
  courtName: string;
  date: string;
  duration: number;
  hourlyRate: number;
  slots: TimeSlotAvailabilityDto[];
}
