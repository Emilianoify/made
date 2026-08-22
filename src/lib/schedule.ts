import { findBusinessHoursByDay, findExceptionByDate } from "@/lib/db/hours";
import {
  isTimeWithinNextDayPart,
  isTimeWithinSameDayPart,
  sortRanges,
} from "@/lib/time-range";
import type { StoreStatus, TimeRange } from "@/types/hours";

const TIMEZONE = "America/Argentina/Buenos_Aires";

const CLOSED_OUT_OF_HOURS = "Fuera del horario de atención";
const CLOSED_BY_EXCEPTION = "Cerrado por excepción";

interface ArgentinaNow {
  /** UTC midnight of the current Argentine calendar day, how dates are stored. */
  date: Date;
  dayOfWeek: number;
  /** "HH:MM", 24-hour. */
  time: string;
}

/**
 * Reads the wall clock in Argentina.
 *
 * Uses formatToParts rather than parsing a locale string back into a Date.
 * Round-tripping through `new Date(d.toLocaleString(...))` depends on the
 * runtime producing a format Date's parser happens to accept, which is not
 * guaranteed and is exactly the kind of thing that works on a developer
 * machine and drifts inside a container with a different ICU build.
 */
function getArgentinaNow(): ArgentinaNow {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const value = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "00";

  const date = new Date(
    Date.UTC(Number(value("year")), Number(value("month")) - 1, Number(value("day")))
  );

  return {
    date,
    dayOfWeek: date.getUTCDay(),
    time: `${value("hour")}:${value("minute")}`,
  };
}

function previousDay(date: Date): Date {
  return new Date(date.getTime() - 24 * 60 * 60 * 1000);
}

interface DaySchedule {
  isOpen: boolean;
  ranges: TimeRange[];
  /** Only set when an exception decided this day. */
  reason?: string;
}

/**
 * What a single calendar day looks like, exceptions taking priority.
 *
 * An exception marked open but carrying no windows of its own falls through
 * to the weekday's regular hours — it is a note on the calendar, not a
 * schedule, and treating it as "open with zero windows" would silently close
 * the shop.
 */
async function getDaySchedule(
  date: Date,
  dayOfWeek: number
): Promise<DaySchedule> {
  const exception = await findExceptionByDate(date);

  if (exception) {
    if (!exception.isOpen) {
      return {
        isOpen: false,
        ranges: [],
        reason: exception.reason ?? CLOSED_BY_EXCEPTION,
      };
    }

    if (exception.ranges.length > 0) {
      return {
        isOpen: true,
        ranges: exception.ranges,
        reason: exception.reason ?? undefined,
      };
    }
  }

  const hours = await findBusinessHoursByDay(dayOfWeek);

  return {
    isOpen: hours?.isOpen ?? false,
    ranges: hours?.ranges ?? [],
    reason: exception?.reason ?? undefined,
  };
}

export async function getStoreStatus(): Promise<StoreStatus> {
  const now = getArgentinaNow();
  const yesterdayDate = previousDay(now.date);
  const yesterdayDayOfWeek = (now.dayOfWeek + 6) % 7;

  // Two days are consulted, not one. A window that opened at 20:00 yesterday
  // and closes at 02:00 is still serving at 01:00 today, and it is recorded
  // against yesterday. Asking only about today is why ordering after midnight
  // used to report a closed shop.
  const [today, yesterday] = await Promise.all([
    getDaySchedule(now.date, now.dayOfWeek),
    getDaySchedule(yesterdayDate, yesterdayDayOfWeek),
  ]);

  const activeToday = today.isOpen
    ? today.ranges.find((range) => isTimeWithinSameDayPart(now.time, range))
    : undefined;

  const activeFromYesterday = yesterday.isOpen
    ? yesterday.ranges.find((range) => isTimeWithinNextDayPart(now.time, range))
    : undefined;

  const active = activeToday ?? activeFromYesterday;

  if (active) {
    return {
      isOpen: true,
      opensAt: active.openTime,
      closesAt: active.closeTime,
    };
  }

  // Closed. Point at the next window that still starts today, if there is one,
  // so the banner can say when the shop comes back rather than only that it is
  // shut. A day whose windows have all passed reports no time at all.
  const upcoming = today.isOpen
    ? sortRanges(today.ranges).find((range) => range.openTime > now.time)
    : undefined;

  return {
    isOpen: false,
    reason: today.reason ?? CLOSED_OUT_OF_HOURS,
    opensAt: upcoming?.openTime,
    closesAt: upcoming?.closeTime,
  };
}
