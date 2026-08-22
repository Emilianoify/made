import { describe, expect, it } from "vitest";
import { toDateString, toISOString, toTimeRange } from "@/lib/serialize";

describe("toDateString", () => {
  it("keeps the UTC calendar day, which is how dates are stored", () => {
    expect(toDateString(new Date("2026-08-24T00:00:00.000Z"))).toBe("2026-08-24");
  });

  it("does not shift the day for a late-evening UTC instant", () => {
    // The process runs with TZ pinned to Argentina; reading the local day here
    // would report the 24th for an instant stored as the 25th.
    expect(toDateString(new Date("2026-08-25T02:00:00.000Z"))).toBe("2026-08-25");
  });
});

describe("toISOString", () => {
  it("emits the full UTC instant", () => {
    expect(toISOString(new Date("2026-08-24T15:00:00.000Z"))).toBe(
      "2026-08-24T15:00:00.000Z"
    );
  });
});

describe("toTimeRange", () => {
  it("returns only id, openTime and closeTime", () => {
    const row = {
      id: "r1",
      openTime: "12:00",
      closeTime: "15:00",
      businessHoursId: "bh1",
      createdAt: new Date(),
    };

    // Weekday windows and exception windows live in different tables with extra
    // columns; the API must expose the same three fields for both.
    expect(toTimeRange(row)).toEqual({
      id: "r1",
      openTime: "12:00",
      closeTime: "15:00",
    });
  });
});
