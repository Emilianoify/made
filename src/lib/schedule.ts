import { findBusinessHoursByDay, findExceptionByDate } from "@/lib/db/hours";
import type { StoreStatus } from "@/types/hours";

const TIMEZONE = "America/Argentina/Buenos_Aires";

function getNowInArgentina(): Date {
  const now = new Date();
  const argentinaTime = new Date(
    now.toLocaleString("en-US", { timeZone: TIMEZONE })
  );
  return argentinaTime;
}

function getTodayDateInArgentina(): Date {
  const now = getNowInArgentina();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function getCurrentTimeString(): string {
  const now = getNowInArgentina();
  const hours = now.getHours().toString().padStart(2, "0");
  const minutes = now.getMinutes().toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

function isTimeInRange(
  current: string,
  open: string,
  close: string
): boolean {
  return current >= open && current <= close;
}

export async function getStoreStatus(): Promise<StoreStatus> {
  const todayDate = getTodayDateInArgentina();
  const currentTime = getCurrentTimeString();
  const dayOfWeek = getNowInArgentina().getDay();

  // Check exception first — takes priority
  const exception = await findExceptionByDate(todayDate);

  if (exception) {
    if (!exception.isOpen) {
      return {
        isOpen: false,
        reason: exception.reason ?? "Cerrado por excepción",
      };
    }

    if (exception.openTime && exception.closeTime) {
      const inRange = isTimeInRange(
        currentTime,
        exception.openTime,
        exception.closeTime
      );
      return {
        isOpen: inRange,
        reason: exception.reason ?? undefined,
        opensAt: exception.openTime,
        closesAt: exception.closeTime,
      };
    }
  }

  // Fall back to regular business hours
  const hours = await findBusinessHoursByDay(dayOfWeek);

  if (!hours || !hours.isOpen) {
    return {
      isOpen: false,
      reason: "Fuera del horario de atención",
    };
  }

  const inRange = isTimeInRange(currentTime, hours.openTime, hours.closeTime);

  return {
    isOpen: inRange,
    reason: inRange ? undefined : "Fuera del horario de atención",
    opensAt: hours.openTime,
    closesAt: hours.closeTime,
  };
}
