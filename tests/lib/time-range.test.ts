import { describe, expect, it } from "vitest";
import {
  crossesMidnight,
  isTimeWithinNextDayPart,
  isTimeWithinSameDayPart,
  sortRanges,
} from "@/lib/time-range";

const range = (openTime: string, closeTime: string) => ({ openTime, closeTime });

describe("crossesMidnight", () => {
  it("is false for a window that opens and closes on the same day", () => {
    expect(crossesMidnight(range("09:00", "18:00"))).toBe(false);
  });

  it("is true when the closing time is earlier than the opening time", () => {
    expect(crossesMidnight(range("20:00", "02:00"))).toBe(true);
  });

  it("treats a midnight close as crossing, so 20:00-00:00 ends at midnight", () => {
    expect(crossesMidnight(range("20:00", "00:00"))).toBe(true);
  });

  it("treats equal times as a full 24-hour window, not an empty one", () => {
    // The schema rejects equal times precisely because this is what they mean
    // here; the rule itself must still be unambiguous.
    expect(crossesMidnight(range("14:00", "14:00"))).toBe(true);
  });
});

describe("isTimeWithinSameDayPart", () => {
  const lunch = range("12:00", "15:00");

  it("includes both ends", () => {
    expect(isTimeWithinSameDayPart("12:00", lunch)).toBe(true);
    expect(isTimeWithinSameDayPart("15:00", lunch)).toBe(true);
  });

  it("excludes times outside the window", () => {
    expect(isTimeWithinSameDayPart("11:59", lunch)).toBe(false);
    expect(isTimeWithinSameDayPart("15:01", lunch)).toBe(false);
  });

  it("covers only the evening half of a window that crosses midnight", () => {
    const night = range("20:00", "02:00");

    expect(isTimeWithinSameDayPart("20:00", night)).toBe(true);
    expect(isTimeWithinSameDayPart("23:30", night)).toBe(true);
    // 01:00 belongs to the next calendar day and is answered elsewhere.
    expect(isTimeWithinSameDayPart("01:00", night)).toBe(false);
    expect(isTimeWithinSameDayPart("19:59", night)).toBe(false);
  });
});

describe("isTimeWithinNextDayPart", () => {
  it("is always false for a window that does not cross midnight", () => {
    const lunch = range("12:00", "15:00");

    expect(isTimeWithinNextDayPart("13:00", lunch)).toBe(false);
    expect(isTimeWithinNextDayPart("00:30", lunch)).toBe(false);
  });

  it("covers the early-morning half of a window that crosses midnight", () => {
    const night = range("20:00", "02:00");

    expect(isTimeWithinNextDayPart("00:00", night)).toBe(true);
    expect(isTimeWithinNextDayPart("01:00", night)).toBe(true);
    expect(isTimeWithinNextDayPart("02:00", night)).toBe(true);
    expect(isTimeWithinNextDayPart("02:01", night)).toBe(false);
  });

  it("lets a 00:00 close spill no further than midnight itself", () => {
    const night = range("20:00", "00:00");

    expect(isTimeWithinNextDayPart("00:00", night)).toBe(true);
    expect(isTimeWithinNextDayPart("00:01", night)).toBe(false);
  });
});

describe("the two halves together cover a midnight-crossing window exactly once", () => {
  const night = range("20:00", "02:00");
  const inWindow = ["20:00", "22:15", "23:59"];
  const inSpill = ["00:00", "01:30", "02:00"];
  const outside = ["02:01", "10:00", "19:59"];

  it.each(inWindow)("%s is served by the window's own day", (time) => {
    expect(isTimeWithinSameDayPart(time, night)).toBe(true);
    expect(isTimeWithinNextDayPart(time, night)).toBe(false);
  });

  it.each(inSpill)("%s is served by the following day", (time) => {
    expect(isTimeWithinSameDayPart(time, night)).toBe(false);
    expect(isTimeWithinNextDayPart(time, night)).toBe(true);
  });

  it.each(outside)("%s is served by neither", (time) => {
    expect(isTimeWithinSameDayPart(time, night)).toBe(false);
    expect(isTimeWithinNextDayPart(time, night)).toBe(false);
  });
});

describe("sortRanges", () => {
  it("orders by opening time", () => {
    const sorted = sortRanges([
      range("20:00", "23:00"),
      range("09:00", "12:00"),
      range("15:00", "18:00"),
    ]);

    expect(sorted.map((r) => r.openTime)).toEqual(["09:00", "15:00", "20:00"]);
  });

  it("does not mutate the array it is given", () => {
    const input = [range("20:00", "23:00"), range("09:00", "12:00")];

    sortRanges(input);

    expect(input.map((r) => r.openTime)).toEqual(["20:00", "09:00"]);
  });
});
