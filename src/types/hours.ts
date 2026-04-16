export interface BusinessHours {
  id: string;
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  isOpen: boolean;
}

export interface ScheduleException {
  id: string;
  date: string;
  isOpen: boolean;
  openTime: string | null;
  closeTime: string | null;
  reason: string | null;
  createdAt: string;
}

export interface StoreStatus {
  isOpen: boolean;
  reason?: string;
  opensAt?: string;
  closesAt?: string;
}
