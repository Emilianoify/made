import { describe, expect, it } from "vitest";
import {
  bulkUpdateBusinessHoursSchema,
  createScheduleExceptionSchema,
  updateScheduleExceptionSchema,
} from "@/schemas/hours";
import { MAX_RANGES_PER_DAY } from "@/constants/hours";

const range = (openTime: string, closeTime: string) => ({ openTime, closeTime });

const day = (dayOfWeek: number, ranges = [range("12:00", "15:00")]) => ({
  dayOfWeek,
  isOpen: true,
  ranges,
});

const week = (overrides: Record<number, unknown> = {}) => ({
  hours: Array.from({ length: 7 }, (_, i) => overrides[i] ?? day(i)),
});

describe("bulkUpdateBusinessHoursSchema", () => {
  it("accepts a full week", () => {
    expect(bulkUpdateBusinessHoursSchema.safeParse(week()).success).toBe(true);
  });

  it("requires all seven days, so a partial write cannot orphan a weekday", () => {
    const six = { hours: Array.from({ length: 6 }, (_, i) => day(i)) };

    expect(bulkUpdateBusinessHoursSchema.safeParse(six).success).toBe(false);
  });

  it("rejects a day marked open with no windows", () => {
    const result = bulkUpdateBusinessHoursSchema.safeParse(
      week({ 1: { dayOfWeek: 1, isOpen: true, ranges: [] } })
    );

    expect(result.success).toBe(false);
  });

  it("accepts a day marked closed with no windows", () => {
    const result = bulkUpdateBusinessHoursSchema.safeParse(
      week({ 1: { dayOfWeek: 1, isOpen: false, ranges: [] } })
    );

    expect(result.success).toBe(true);
  });

  it("accepts a window that runs past midnight", () => {
    const result = bulkUpdateBusinessHoursSchema.safeParse(
      week({ 1: day(1, [range("20:00", "02:00")]) })
    );

    expect(result.success).toBe(true);
  });

  it("rejects equal open and close times, which would mean a 24-hour window", () => {
    const result = bulkUpdateBusinessHoursSchema.safeParse(
      week({ 1: day(1, [range("14:00", "14:00")]) })
    );

    expect(result.success).toBe(false);
  });

  it.each(["24:00", "12:60", "9:00", "0900", "", "noon"])(
    "rejects %j as a time",
    (value) => {
      const result = bulkUpdateBusinessHoursSchema.safeParse(
        week({ 1: day(1, [range(value, "15:00")]) })
      );

      expect(result.success).toBe(false);
    }
  );

  it.each(["00:00", "09:05", "23:59"])("accepts %j as a time", (value) => {
    const result = bulkUpdateBusinessHoursSchema.safeParse(
      week({ 1: day(1, [range(value, "10:30")]) })
    );

    expect(result.success).toBe(true);
  });

  it(`caps a day at ${MAX_RANGES_PER_DAY} windows`, () => {
    const tooMany = Array.from({ length: MAX_RANGES_PER_DAY + 1 }, (_, i) =>
      range(`0${i}:00`.slice(-5), `0${i}:30`.slice(-5))
    );

    const result = bulkUpdateBusinessHoursSchema.safeParse(week({ 1: day(1, tooMany) }));

    expect(result.success).toBe(false);
  });

  it.each([-1, 7, 1.5])("rejects %s as a weekday", (dayOfWeek) => {
    const result = bulkUpdateBusinessHoursSchema.safeParse(
      week({ 1: { ...day(1), dayOfWeek } })
    );

    expect(result.success).toBe(false);
  });
});

describe("createScheduleExceptionSchema", () => {
  const exception = (overrides: Record<string, unknown> = {}) => ({
    date: "2026-08-24",
    isOpen: false,
    ...overrides,
  });

  it("accepts a closed date with a reason", () => {
    const result = createScheduleExceptionSchema.safeParse(
      exception({ reason: "Feriado" })
    );

    expect(result.success).toBe(true);
  });

  it("defaults ranges to an empty list", () => {
    const result = createScheduleExceptionSchema.parse(exception());

    expect(result.ranges).toEqual([]);
  });

  it("allows an open exception with NO windows — 'open as usual on this date'", () => {
    const result = createScheduleExceptionSchema.safeParse(
      exception({ isOpen: true, ranges: [] })
    );

    expect(result.success).toBe(true);
  });

  it("rejects a closed date that also carries windows", () => {
    const result = createScheduleExceptionSchema.safeParse(
      exception({ isOpen: false, ranges: [range("12:00", "15:00")] })
    );

    expect(result.success).toBe(false);
  });

  it.each(["24/08/2026", "2026-8-24", "2026-13-01", "not-a-date"])(
    "rejects %j as a date",
    (date) => {
      expect(createScheduleExceptionSchema.safeParse(exception({ date })).success).toBe(
        false
      );
    }
  );
});

describe("updateScheduleExceptionSchema", () => {
  it("treats an absent ranges field as 'leave the windows alone'", () => {
    const result = updateScheduleExceptionSchema.parse({ reason: "Otro motivo" });

    // Absent must stay absent: an empty array here would wipe the windows.
    expect(result.ranges).toBeUndefined();
    expect("ranges" in result).toBe(false);
  });

  it("still refuses to close a date while keeping its windows", () => {
    const result = updateScheduleExceptionSchema.safeParse({
      isOpen: false,
      ranges: [range("12:00", "15:00")],
    });

    expect(result.success).toBe(false);
  });

  it("accepts an empty object, which changes nothing", () => {
    expect(updateScheduleExceptionSchema.safeParse({}).success).toBe(true);
  });
});
