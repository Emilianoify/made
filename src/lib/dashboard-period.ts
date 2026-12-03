const TIMEZONE = "America/Argentina/Buenos_Aires";

/** Half-open: `from` is included, `to` is not. */
export interface DateRange {
  from: Date;
  to: Date;
}

export interface DashboardPeriod {
  today: DateRange;
  thisMonth: DateRange;
  lastMonth: DateRange;
}

const WALL_CLOCK = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

interface WallClock {
  year: number;
  /** 1-12. */
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** Reads Argentina's calendar and clock via formatToParts, as schedule.ts does. */
function wallClock(instant: Date): WallClock {
  const parts = WALL_CLOCK.formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

/** How far Argentina's wall clock is ahead of UTC at this instant, in ms. */
function offsetAt(instant: Date): number {
  const w = wallClock(instant);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * The instant Argentina's calendar reaches 00:00 on the given day. Month and
 * day overflow like Date.UTC (month 13 is January of the next year).
 */
function argentineMidnight(year: number, month: number, day: number): Date {
  const guess = Date.UTC(year, month - 1, day);
  return new Date(guess - offsetAt(new Date(guess)));
}

/**
 * Today, this month and last month as Argentina counts them, expressed as UTC
 * instants for querying `createdAt`. The server's own timezone plays no part.
 */
export function dashboardPeriod(now: Date): DashboardPeriod {
  const { year, month, day } = wallClock(now);

  return {
    today: {
      from: argentineMidnight(year, month, day),
      to: argentineMidnight(year, month, day + 1),
    },
    thisMonth: {
      from: argentineMidnight(year, month, 1),
      to: argentineMidnight(year, month + 1, 1),
    },
    lastMonth: {
      from: argentineMidnight(year, month - 1, 1),
      to: argentineMidnight(year, month, 1),
    },
  };
}
