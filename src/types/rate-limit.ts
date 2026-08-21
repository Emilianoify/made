/**
 * Outcome of consuming one request against a rate limit window.
 *
 * `resetAt` is an absolute epoch timestamp in milliseconds so the value stays
 * meaningful across a store boundary (an out-of-process store cannot hand back
 * a "seconds from now" that is still accurate by the time it is read).
 */
export interface RateLimitVerdict {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

/**
 * The storage seam for rate limiting.
 *
 * The only implementation today is in-memory (`src/lib/rate-limit-store.ts`),
 * which is the correct choice for a single container. Moving to Redis means
 * writing a second class against this interface and swapping the instance
 * exported by that one file — no call site changes.
 *
 * `consume` counts the current request and returns the resulting verdict, so a
 * distributed implementation can perform the whole read-modify-write as one
 * atomic server-side operation.
 */
export interface RateLimitStore {
  consume(
    key: string,
    limit: number,
    windowMs: number
  ): Promise<RateLimitVerdict>;
}

/** A named limit: `limit` requests allowed per `windowMs` per key. */
export interface RateLimitPolicy {
  /** Namespaces the key so two policies never share a counter. */
  name: string;
  limit: number;
  windowMs: number;
}
