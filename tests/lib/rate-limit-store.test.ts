import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rateLimitStore } from "@/lib/rate-limit-store";

const WINDOW_MS = 60_000;

/**
 * The store is a process-wide singleton, exactly as the app uses it, so every
 * test keys on its own name to avoid inheriting another test's counter.
 */
let counter = 0;
const freshKey = () => `test-key-${counter++}`;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-08-24T12:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("MemoryRateLimitStore.consume", () => {
  it("allows requests up to the limit and refuses the one after", async () => {
    const key = freshKey();

    for (let i = 0; i < 3; i++) {
      await expect(rateLimitStore.consume(key, 3, WINDOW_MS)).resolves.toMatchObject(
        { allowed: true }
      );
    }

    await expect(rateLimitStore.consume(key, 3, WINDOW_MS)).resolves.toMatchObject({
      allowed: false,
    });
  });

  it("counts down the remaining budget and floors it at zero", async () => {
    const key = freshKey();

    const first = await rateLimitStore.consume(key, 2, WINDOW_MS);
    const second = await rateLimitStore.consume(key, 2, WINDOW_MS);
    const third = await rateLimitStore.consume(key, 2, WINDOW_MS);

    expect(first.remaining).toBe(1);
    expect(second.remaining).toBe(0);
    // Over budget must not report a negative allowance.
    expect(third.remaining).toBe(0);
  });

  it("keeps separate keys on separate budgets", async () => {
    const mine = freshKey();
    const yours = freshKey();

    await rateLimitStore.consume(mine, 1, WINDOW_MS);
    await expect(rateLimitStore.consume(mine, 1, WINDOW_MS)).resolves.toMatchObject(
      { allowed: false }
    );

    await expect(rateLimitStore.consume(yours, 1, WINDOW_MS)).resolves.toMatchObject(
      { allowed: true }
    );
  });

  it("reports a reset instant one window ahead of the first request", async () => {
    const key = freshKey();
    const start = Date.now();

    const verdict = await rateLimitStore.consume(key, 5, WINDOW_MS);

    expect(verdict.resetAt).toBe(start + WINDOW_MS);
  });

  it("keeps the reset instant fixed for the whole window", async () => {
    const key = freshKey();
    const first = await rateLimitStore.consume(key, 5, WINDOW_MS);

    vi.setSystemTime(new Date(Date.now() + 30_000));
    const second = await rateLimitStore.consume(key, 5, WINDOW_MS);

    // Fixed window, not sliding: a later request must not push the reset out.
    expect(second.resetAt).toBe(first.resetAt);
  });

  it("starts a fresh budget once the window has expired", async () => {
    const key = freshKey();

    await rateLimitStore.consume(key, 1, WINDOW_MS);
    await expect(rateLimitStore.consume(key, 1, WINDOW_MS)).resolves.toMatchObject(
      { allowed: false }
    );

    vi.setSystemTime(new Date(Date.now() + WINDOW_MS + 1));

    await expect(rateLimitStore.consume(key, 1, WINDOW_MS)).resolves.toMatchObject({
      allowed: true,
      remaining: 0,
    });
  });

  it("echoes back the limit it was asked to enforce", async () => {
    const verdict = await rateLimitStore.consume(freshKey(), 7, WINDOW_MS);

    expect(verdict.limit).toBe(7);
  });

  it("expires a key it has not seen again, instead of holding it forever", async () => {
    const key = freshKey();
    await rateLimitStore.consume(key, 1, WINDOW_MS);

    // Past the window and past the sweep interval, so housekeeping runs on the
    // next request. The observable contract is that the key is spendable again.
    vi.setSystemTime(new Date(Date.now() + WINDOW_MS * 2));

    await expect(rateLimitStore.consume(key, 1, WINDOW_MS)).resolves.toMatchObject({
      allowed: true,
    });
  });
});
