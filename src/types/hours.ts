/**
 * A serving window, "HH:MM" in both fields.
 *
 * `closeTime <= openTime` means the window ends on the following calendar
 * day: 20:00-02:00 and 20:00-00:00 both cross midnight. See
 * `src/lib/time-range.ts`, which is the single place that rule is encoded.
 */
export interface TimeRange {
  id: string;
  openTime: string;
  closeTime: string;
}

export interface BusinessHours {
  id: string;
  dayOfWeek: number;
  isOpen: boolean;
  ranges: TimeRange[];
}

export interface ScheduleException {
  id: string;
  date: string;
  isOpen: boolean;
  reason: string | null;
  createdAt: string;
  ranges: TimeRange[];
}

export interface StoreStatus {
  isOpen: boolean;
  reason?: string;
  opensAt?: string;
  closesAt?: string;
}
