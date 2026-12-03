import { describe, expect, it } from "vitest";
import { dashboardPeriod } from "@/lib/dashboard-period";

/** Argentina is UTC-3 all year, so local midnight is 03:00 UTC. */
const iso = (range: { from: Date; to: Date }) => ({
  from: range.from.toISOString(),
  to: range.to.toISOString(),
});

describe("dashboardPeriod", () => {
  it("spans the current Argentine month from its first midnight to the next month's", () => {
    const period = dashboardPeriod(new Date("2026-12-03T15:00:00.000Z"));

    expect(iso(period.thisMonth)).toEqual({
      from: "2026-12-01T03:00:00.000Z",
      to: "2027-01-01T03:00:00.000Z",
    });
  });

  it("spans the previous month up to where this one starts", () => {
    const period = dashboardPeriod(new Date("2026-12-03T15:00:00.000Z"));

    expect(iso(period.lastMonth)).toEqual({
      from: "2026-11-01T03:00:00.000Z",
      to: "2026-12-01T03:00:00.000Z",
    });
  });

  it("spans today from Argentine midnight to the next", () => {
    const period = dashboardPeriod(new Date("2026-12-03T15:00:00.000Z"));

    expect(iso(period.today)).toEqual({
      from: "2026-12-03T03:00:00.000Z",
      to: "2026-12-04T03:00:00.000Z",
    });
  });

  it("rolls the previous month back into December of last year in January", () => {
    const period = dashboardPeriod(new Date("2027-01-15T12:00:00.000Z"));

    expect(iso(period.thisMonth)).toEqual({
      from: "2027-01-01T03:00:00.000Z",
      to: "2027-02-01T03:00:00.000Z",
    });
    expect(iso(period.lastMonth)).toEqual({
      from: "2026-12-01T03:00:00.000Z",
      to: "2027-01-01T03:00:00.000Z",
    });
  });

  it("ends a leap February on March 1st", () => {
    const period = dashboardPeriod(new Date("2028-02-29T20:00:00.000Z"));

    expect(iso(period.thisMonth)).toEqual({
      from: "2028-02-01T03:00:00.000Z",
      to: "2028-03-01T03:00:00.000Z",
    });
    expect(iso(period.today)).toEqual({
      from: "2028-02-29T03:00:00.000Z",
      to: "2028-03-01T03:00:00.000Z",
    });
  });

  it("counts an instant just after midnight UTC as the previous Argentine day and month", () => {
    // 01:30 UTC on Dec 1st is 22:30 on Nov 30th in Buenos Aires.
    const period = dashboardPeriod(new Date("2026-12-01T01:30:00.000Z"));

    expect(iso(period.today)).toEqual({
      from: "2026-11-30T03:00:00.000Z",
      to: "2026-12-01T03:00:00.000Z",
    });
    expect(iso(period.thisMonth)).toEqual({
      from: "2026-11-01T03:00:00.000Z",
      to: "2026-12-01T03:00:00.000Z",
    });
    expect(iso(period.lastMonth)).toEqual({
      from: "2026-10-01T03:00:00.000Z",
      to: "2026-11-01T03:00:00.000Z",
    });
  });

  it("puts Argentine midnight itself in the new month", () => {
    const period = dashboardPeriod(new Date("2026-12-01T03:00:00.000Z"));

    expect(period.thisMonth.from.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(period.today.from.toISOString()).toBe("2026-12-01T03:00:00.000Z");
  });
});
