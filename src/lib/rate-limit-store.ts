import {
  RATE_LIMIT_MAX_ENTRIES,
  RATE_LIMIT_SWEEP_INTERVAL_MS,
} from "@/constants/rate-limit";
import type { RateLimitStore, RateLimitVerdict } from "@/types/rate-limit";

/**
 * THIS FILE IS THE SWAP POINT.
 *
 * The app deploys as a single container, so counters live in this process's
 * memory: no Redis, no network hop, no extra thing to operate. If the app ever
 * runs as more than one replica, write a `RedisRateLimitStore implements
 * RateLimitStore` and change the `rateLimitStore` export below — nothing else
 * in the codebase touches the storage.
 */

interface CounterWindow {
  count: number;
  /** Epoch ms at which this window expires. */
  resetAt: number;
}

/**
 * Fixed-window counter.
 *
 * Fixed windows allow a burst of up to 2x the limit across a window boundary.
 * That is an acceptable trade here — the limits exist to stop sustained abuse
 * of an argon2 endpoint and to bound row spam, not to shape traffic precisely —
 * and it buys an implementation with no timers and no per-request allocation.
 */
class MemoryRateLimitStore implements RateLimitStore {
  private readonly windows = new Map<string, CounterWindow>();
  private lastSweepAt = Date.now();

  consume(
    key: string,
    limit: number,
    windowMs: number
  ): Promise<RateLimitVerdict> {
    const now = Date.now();
    this.sweep(now);

    let window = this.windows.get(key);

    if (!window || window.resetAt <= now) {
      window = { count: 0, resetAt: now + windowMs };
      // Delete before re-inserting so Map iteration order stays "oldest window
      // first". The size-ceiling eviction below relies on that ordering.
      this.windows.delete(key);
      this.windows.set(key, window);
    }

    window.count += 1;

    return Promise.resolve({
      allowed: window.count <= limit,
      limit,
      remaining: Math.max(0, limit - window.count),
      resetAt: window.resetAt,
    });
  }

  /**
   * Drops expired windows. Without this the map grows one entry per distinct
   * client address forever, which is itself the memory-exhaustion bug the rate
   * limiter exists to prevent.
   *
   * Sweeping is amortised onto request handling (no `setInterval`, which would
   * keep a handle alive and misbehave across dev hot reloads) and is skipped
   * unless enough time has passed or the map has grown past its ceiling.
   */
  private sweep(now: number): void {
    const overCeiling = this.windows.size > RATE_LIMIT_MAX_ENTRIES;
    if (
      !overCeiling &&
      now - this.lastSweepAt < RATE_LIMIT_SWEEP_INTERVAL_MS
    ) {
      return;
    }

    this.lastSweepAt = now;

    for (const [key, window] of this.windows) {
      if (window.resetAt <= now) {
        this.windows.delete(key);
      }
    }

    // Hard ceiling. Only reachable under a flood of distinct addresses within a
    // single window, where every entry is still live. Evicting the oldest
    // windows can hand an attacker a reset, but an unbounded map would hand
    // them the whole process, so bounded memory wins.
    if (this.windows.size > RATE_LIMIT_MAX_ENTRIES) {
      let toRemove = this.windows.size - RATE_LIMIT_MAX_ENTRIES;
      for (const key of this.windows.keys()) {
        this.windows.delete(key);
        toRemove -= 1;
        if (toRemove <= 0) break;
      }
    }
  }
}

// Counters must survive module re-evaluation, otherwise a dev hot reload (or a
// second evaluation of this module in the same process) silently resets every
// window. Same pattern as `src/lib/prisma.ts`.
const globalForRateLimit = globalThis as typeof globalThis & {
  rateLimitStore: RateLimitStore | undefined;
};

export const rateLimitStore: RateLimitStore =
  globalForRateLimit.rateLimitStore ?? new MemoryRateLimitStore();

if (process.env.NODE_ENV !== "production") {
  globalForRateLimit.rateLimitStore = rateLimitStore;
}
