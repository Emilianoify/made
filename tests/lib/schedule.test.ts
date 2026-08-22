import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TimeRange } from "@/types/hours";

const db = vi.hoisted(() => ({
  findBusinessHoursByDay: vi.fn(),
  findExceptionByDate: vi.fn(),
}));

vi.mock("@/lib/db/hours", () => db);

const { getStoreStatus } = await import("@/lib/schedule");

/**
 * 2026-08-24 is a Monday. Argentina is UTC-3 with no daylight saving, so every
 * UTC instant below is the local wall clock plus three hours.
 */
const MONDAY = 1;
const TUESDAY = 2;
const SUNDAY = 0;

const at = (utc: string) => vi.setSystemTime(new Date(utc));

const range = (openTime: string, closeTime: string): TimeRange => ({
  id: `${openTime}-${closeTime}`,
  openTime,
  closeTime,
});

interface DayFixture {
  isOpen: boolean;
  ranges: TimeRange[];
}

interface ExceptionFixture {
  isOpen: boolean;
  reason: string | null;
  ranges: TimeRange[];
}

function givenSchedule(
  weekdays: Partial<Record<number, DayFixture>>,
  exceptions: Record<string, ExceptionFixture> = {}
): void {
  db.findBusinessHoursByDay.mockImplementation(async (dayOfWeek: number) =>
    weekdays[dayOfWeek] ?? null
  );
  db.findExceptionByDate.mockImplementation(async (date: Date) => {
    return exceptions[date.toISOString().slice(0, 10)] ?? null;
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getStoreStatus — inside a window", () => {
  it("reports open during a plain daytime window", async () => {
    at("2026-08-24T15:00:00.000Z"); // Monday 12:00 local
    givenSchedule({ [MONDAY]: { isOpen: true, ranges: [range("12:00", "15:00")] } });

    expect(await getStoreStatus()).toEqual({
      isOpen: true,
      opensAt: "12:00",
      closesAt: "15:00",
    });
  });

  it("picks the window the clock is actually in when a day has several", async () => {
    at("2026-08-24T23:30:00.000Z"); // Monday 20:30 local
    givenSchedule({
      [MONDAY]: {
        isOpen: true,
        ranges: [range("12:00", "15:00"), range("20:00", "23:30")],
      },
    });

    expect(await getStoreStatus()).toMatchObject({
      isOpen: true,
      opensAt: "20:00",
      closesAt: "23:30",
    });
  });

  it("is still open at the exact closing minute", async () => {
    at("2026-08-24T18:00:00.000Z"); // Monday 15:00 local
    givenSchedule({ [MONDAY]: { isOpen: true, ranges: [range("12:00", "15:00")] } });

    expect(await getStoreStatus()).toMatchObject({ isOpen: true });
  });
});

describe("getStoreStatus — windows that run past midnight", () => {
  it("is open after midnight on YESTERDAY's window", async () => {
    at("2026-08-25T04:00:00.000Z"); // Tuesday 01:00 local
    givenSchedule({
      [MONDAY]: { isOpen: true, ranges: [range("20:00", "02:00")] },
      [TUESDAY]: { isOpen: false, ranges: [] },
    });

    expect(await getStoreStatus()).toEqual({
      isOpen: true,
      opensAt: "20:00",
      closesAt: "02:00",
    });
  });

  it("closes once yesterday's window has run out", async () => {
    at("2026-08-25T05:01:00.000Z"); // Tuesday 02:01 local
    givenSchedule({
      [MONDAY]: { isOpen: true, ranges: [range("20:00", "02:00")] },
      [TUESDAY]: { isOpen: false, ranges: [] },
    });

    expect(await getStoreStatus()).toMatchObject({ isOpen: false });
  });

  it("ignores yesterday's window when yesterday was marked closed", async () => {
    at("2026-08-25T04:00:00.000Z"); // Tuesday 01:00 local
    givenSchedule({
      [MONDAY]: { isOpen: false, ranges: [range("20:00", "02:00")] },
      [TUESDAY]: { isOpen: false, ranges: [] },
    });

    expect(await getStoreStatus()).toMatchObject({ isOpen: false });
  });

  it("resolves yesterday across a week boundary (Monday 01:00 asks Sunday)", async () => {
    at("2026-08-24T04:00:00.000Z"); // Monday 01:00 local
    givenSchedule({
      [SUNDAY]: { isOpen: true, ranges: [range("21:00", "03:00")] },
      [MONDAY]: { isOpen: false, ranges: [] },
    });

    expect(await getStoreStatus()).toMatchObject({
      isOpen: true,
      opensAt: "21:00",
      closesAt: "03:00",
    });
  });
});

describe("getStoreStatus — closed", () => {
  it("points at the next window that still starts today", async () => {
    at("2026-08-24T13:00:00.000Z"); // Monday 10:00 local
    givenSchedule({
      [MONDAY]: {
        isOpen: true,
        ranges: [range("20:00", "23:00"), range("12:00", "15:00")],
      },
    });

    expect(await getStoreStatus()).toEqual({
      isOpen: false,
      reason: "Fuera del horario de atención",
      // The earliest window still ahead, not the first one stored.
      opensAt: "12:00",
      closesAt: "15:00",
    });
  });

  it("reports no upcoming time once every window of the day has passed", async () => {
    at("2026-08-25T02:00:00.000Z"); // Monday 23:00 local
    givenSchedule({
      [MONDAY]: { isOpen: true, ranges: [range("12:00", "15:00")] },
    });

    expect(await getStoreStatus()).toEqual({
      isOpen: false,
      reason: "Fuera del horario de atención",
      opensAt: undefined,
      closesAt: undefined,
    });
  });

  it("is closed when the weekday has no row at all", async () => {
    at("2026-08-24T15:00:00.000Z");
    givenSchedule({});

    expect(await getStoreStatus()).toMatchObject({
      isOpen: false,
      reason: "Fuera del horario de atención",
    });
  });
});

describe("getStoreStatus — exceptions", () => {
  it("a closed exception shuts the day and reports its reason", async () => {
    at("2026-08-24T15:00:00.000Z"); // Monday 12:00 local, inside regular hours
    givenSchedule(
      { [MONDAY]: { isOpen: true, ranges: [range("12:00", "15:00")] } },
      {
        "2026-08-24": { isOpen: false, reason: "Feriado", ranges: [] },
      }
    );

    expect(await getStoreStatus()).toMatchObject({
      isOpen: false,
      reason: "Feriado",
    });
  });

  it("falls back to a generic reason when the exception gives none", async () => {
    at("2026-08-24T15:00:00.000Z");
    givenSchedule(
      { [MONDAY]: { isOpen: true, ranges: [range("12:00", "15:00")] } },
      { "2026-08-24": { isOpen: false, reason: null, ranges: [] } }
    );

    expect(await getStoreStatus()).toMatchObject({
      isOpen: false,
      reason: "Cerrado por excepción",
    });
  });

  it("an open exception with its own windows replaces the weekday's", async () => {
    at("2026-08-24T22:00:00.000Z"); // Monday 19:00 local — outside regular hours
    givenSchedule(
      { [MONDAY]: { isOpen: true, ranges: [range("12:00", "15:00")] } },
      {
        "2026-08-24": {
          isOpen: true,
          reason: "Horario especial",
          ranges: [range("18:00", "21:00")],
        },
      }
    );

    expect(await getStoreStatus()).toMatchObject({
      isOpen: true,
      opensAt: "18:00",
      closesAt: "21:00",
    });
  });

  it("an open exception with NO windows falls through to the weekday's hours", async () => {
    at("2026-08-24T15:00:00.000Z"); // Monday 12:00 local
    givenSchedule(
      { [MONDAY]: { isOpen: true, ranges: [range("12:00", "15:00")] } },
      { "2026-08-24": { isOpen: true, reason: "Abrimos igual", ranges: [] } }
    );

    // "Open as usual on this date" must not read as "open with zero windows".
    expect(await getStoreStatus()).toMatchObject({
      isOpen: true,
      opensAt: "12:00",
      closesAt: "15:00",
    });
  });

  it("a closed exception on YESTERDAY cancels its past-midnight window", async () => {
    at("2026-08-25T04:00:00.000Z"); // Tuesday 01:00 local
    givenSchedule(
      {
        [MONDAY]: { isOpen: true, ranges: [range("20:00", "02:00")] },
        [TUESDAY]: { isOpen: false, ranges: [] },
      },
      { "2026-08-24": { isOpen: false, reason: "Feriado", ranges: [] } }
    );

    expect(await getStoreStatus()).toMatchObject({ isOpen: false });
  });
});

describe("getStoreStatus — the Argentine clock", () => {
  it("reads the Argentine calendar day, not the UTC one", async () => {
    // 02:00 UTC on Tuesday is still 23:00 Monday in Argentina. Asking the UTC
    // day here would consult Tuesday and report a closed shop.
    at("2026-08-25T02:00:00.000Z");
    givenSchedule({
      [MONDAY]: { isOpen: true, ranges: [range("20:00", "23:30")] },
      [TUESDAY]: { isOpen: false, ranges: [] },
    });

    expect(await getStoreStatus()).toMatchObject({ isOpen: true });
    expect(db.findBusinessHoursByDay).toHaveBeenCalledWith(MONDAY);
    expect(db.findExceptionByDate).toHaveBeenCalledWith(
      new Date("2026-08-24T00:00:00.000Z")
    );
  });

  it("looks up exceptions by UTC midnight of the Argentine day", async () => {
    at("2026-08-24T15:00:00.000Z");
    givenSchedule({ [MONDAY]: { isOpen: true, ranges: [range("12:00", "15:00")] } });

    await getStoreStatus();

    expect(db.findExceptionByDate).toHaveBeenCalledWith(
      new Date("2026-08-24T00:00:00.000Z")
    );
    expect(db.findExceptionByDate).toHaveBeenCalledWith(
      new Date("2026-08-23T00:00:00.000Z")
    );
  });
});
