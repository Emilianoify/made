import { afterEach, describe, expect, it, vi } from "vitest";
import {
  rateLimitHeaders,
  resolveClientAddress,
  tooManyRequestsResponse,
} from "@/lib/rate-limit";
import { RATE_LIMIT_UNKNOWN_KEY } from "@/constants/rate-limit";

const headersWith = (bag: Record<string, string>) => new Headers(bag);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("resolveClientAddress — proxy not trusted (the default)", () => {
  it("takes the RIGHTMOST X-Forwarded-For entry, the one a client cannot forge", () => {
    // Next appends the socket address when the header is absent, so the entries
    // a client sent itself sit to the LEFT of the real peer.
    const address = resolveClientAddress(
      headersWith({ "x-forwarded-for": "9.9.9.9, 8.8.8.8, 203.0.113.5" })
    );

    expect(address).toBe("203.0.113.5");
  });

  it("ignores X-Real-IP, which is meaningless without a proxy in front", () => {
    const address = resolveClientAddress(
      headersWith({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "203.0.113.5" })
    );

    expect(address).toBe("203.0.113.5");
  });

  it("falls back to the shared unknown bucket when there is no header", () => {
    expect(resolveClientAddress(headersWith({}))).toBe(RATE_LIMIT_UNKNOWN_KEY);
  });

  it("falls back to the unknown bucket when the header is empty", () => {
    expect(resolveClientAddress(headersWith({ "x-forwarded-for": "  " }))).toBe(
      RATE_LIMIT_UNKNOWN_KEY
    );
  });
});

describe("resolveClientAddress — proxy trusted", () => {
  it("prefers X-Real-IP, which nginx overwrites rather than appends to", () => {
    vi.stubEnv("TRUST_PROXY", "true");

    const address = resolveClientAddress(
      headersWith({ "x-real-ip": "203.0.113.5", "x-forwarded-for": "9.9.9.9" })
    );

    expect(address).toBe("203.0.113.5");
  });

  it("takes the LEFTMOST X-Forwarded-For entry when X-Real-IP is absent", () => {
    vi.stubEnv("TRUST_PROXY", "true");

    const address = resolveClientAddress(
      headersWith({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" })
    );

    expect(address).toBe("203.0.113.5");
  });

  it.each(["1", "true", "TRUE", " True "])("treats %j as trusted", (value) => {
    vi.stubEnv("TRUST_PROXY", value);

    expect(
      resolveClientAddress(headersWith({ "x-real-ip": "203.0.113.5" }))
    ).toBe("203.0.113.5");
  });

  it.each(["0", "false", "yes", ""])("treats %j as NOT trusted", (value) => {
    vi.stubEnv("TRUST_PROXY", value);

    // Untrusted mode reads the rightmost entry instead, so the two modes are
    // distinguishable from the result alone.
    expect(
      resolveClientAddress(
        headersWith({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "9.9.9.9, 203.0.113.5" })
      )
    ).toBe("203.0.113.5");
  });
});

describe("resolveClientAddress — address normalization", () => {
  it.each([
    ["203.0.113.5:52344", "203.0.113.5"],
    ["[2001:db8::1]:443", "2001:db8::1"],
    ["::ffff:10.0.0.1", "10.0.0.1"],
    ["2001:db8::1", "2001:db8::1"],
    ["  203.0.113.5  ", "203.0.113.5"],
  ])("normalizes %j to %j", (raw, expected) => {
    expect(resolveClientAddress(headersWith({ "x-forwarded-for": raw }))).toBe(
      expected
    );
  });

  it("keys the same client to one bucket whether or not a port is attached", () => {
    const withPort = resolveClientAddress(
      headersWith({ "x-forwarded-for": "203.0.113.5:52344" })
    );
    const without = resolveClientAddress(
      headersWith({ "x-forwarded-for": "203.0.113.5" })
    );

    expect(withPort).toBe(without);
  });
});

describe("rateLimitHeaders", () => {
  it("reports the seconds left until the window resets", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-08-24T12:00:00.000Z"));

    const headers = rateLimitHeaders({
      allowed: false,
      limit: 5,
      remaining: 0,
      resetAt: Date.now() + 90_000,
    });

    expect(headers).toEqual({
      "RateLimit-Limit": "5",
      "RateLimit-Remaining": "0",
      "RateLimit-Reset": "90",
      "Retry-After": "90",
    });
  });

  it("never tells a client to retry in zero seconds", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-08-24T12:00:00.000Z"));

    const headers = rateLimitHeaders({
      allowed: false,
      limit: 5,
      remaining: 0,
      resetAt: Date.now() - 5_000,
    });

    expect(headers["Retry-After"]).toBe("1");
  });

  it("rounds a partial second up, so the window is really over on retry", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-08-24T12:00:00.000Z"));

    const headers = rateLimitHeaders({
      allowed: false,
      limit: 5,
      remaining: 0,
      resetAt: Date.now() + 1_200,
    });

    expect(headers["Retry-After"]).toBe("2");
  });
});

describe("tooManyRequestsResponse", () => {
  it("answers 429 with the limit headers and the message", async () => {
    const response = tooManyRequestsResponse(
      { allowed: false, limit: 5, remaining: 0, resetAt: Date.now() + 60_000 },
      "Demasiados intentos"
    );

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBeTruthy();
    await expect(response.json()).resolves.toEqual({
      success: false,
      error: "Demasiados intentos",
    });
  });
});
