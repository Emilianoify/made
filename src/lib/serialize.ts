import type { Decimal } from "@prisma/client/runtime/client";
import type { TimeRange } from "@/types/hours";

export function toNumber(value: Decimal): number {
  return Number(value);
}

export function toISOString(value: Date): string {
  return value.toISOString();
}

export function toDateString(value: Date): string {
  return value.toISOString().split("T")[0];
}

/**
 * Serving windows are shared by weekday hours and schedule exceptions, which
 * store them in separate tables with identical columns. Both API surfaces
 * return the same shape.
 */
export function toTimeRange(value: {
  id: string;
  openTime: string;
  closeTime: string;
}): TimeRange {
  return {
    id: value.id,
    openTime: value.openTime,
    closeTime: value.closeTime,
  };
}
