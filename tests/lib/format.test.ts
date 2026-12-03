import { describe, expect, it } from "vitest";
import { formatPrice } from "@/lib/format";

// Intl puts a no-break space between the symbol and the amount.
const NBSP = " ";

describe("formatPrice", () => {
  it("uses es-AR grouping and drops zero cents", () => {
    expect(formatPrice(2400)).toBe(`$${NBSP}2.400`);
    expect(formatPrice(1234567)).toBe(`$${NBSP}1.234.567`);
    expect(formatPrice(0)).toBe(`$${NBSP}0`);
  });

  it("keeps real cents with a decimal comma", () => {
    expect(formatPrice(2400.5)).toBe(`$${NBSP}2.400,50`);
    expect(formatPrice(15120.25)).toBe(`$${NBSP}15.120,25`);
  });
});
