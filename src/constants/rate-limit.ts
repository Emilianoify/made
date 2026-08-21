import type { RateLimitPolicy } from "@/types/rate-limit";

/** The window every policy below is expressed against, unless stated otherwise. */
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

/**
 * Key used when no client address could be resolved at all. Requests that land
 * here share a single bucket, which is deliberate: an anonymous request with no
 * usable address should not get a free, unlimited lane.
 */
export const RATE_LIMIT_UNKNOWN_KEY = "unknown";

/** Housekeeping bounds for the in-memory store. */
export const RATE_LIMIT_SWEEP_INTERVAL_MS = 60 * 1000;
export const RATE_LIMIT_MAX_ENTRIES = 10_000;

export const RATE_LIMITS = {
  /**
   * The single most important limiter in the app. `/api/auth/login` runs argon2
   * with memoryCost 65536, so every attempt costs ~64 MB of RAM plus real CPU
   * on a container that also serves the public menu. Five attempts per quarter
   * hour is generous for a one-restaurant admin panel and brutal for a brute
   * force. Matches the reference backend's login limiter.
   */
  LOGIN: { name: "login", limit: 5, windowMs: RATE_LIMIT_WINDOW_MS },

  /**
   * Backstop for the argon2 endpoint that does not depend on client address at
   * all. Without it, an attacker who can vary X-Forwarded-For (or simply comes
   * from many addresses) still gets unbounded argon2 work out of the container.
   * Set well above any plausible legitimate volume — one or two admins log in a
   * handful of times a day — so it only ever engages under attack.
   */
  LOGIN_GLOBAL: {
    name: "login-global",
    limit: 100,
    windowMs: RATE_LIMIT_WINDOW_MS,
  },

  /** Matches the reference backend's refresh limiter. */
  REFRESH: { name: "refresh", limit: 30, windowMs: RATE_LIMIT_WINDOW_MS },

  /**
   * Public, unauthenticated order creation. A real customer submits once, maybe
   * three times counting retries. The ceiling is set high enough to survive
   * carrier-grade NAT (many mobile customers can share one address) while still
   * capping row spam in the orders table at 80/hour per address.
   */
  ORDER_CREATE: {
    name: "order-create",
    limit: 20,
    windowMs: RATE_LIMIT_WINDOW_MS,
  },

  /**
   * Image upload/delete, keyed by admin user id. Each upload buffers the file
   * in memory and re-encodes it with sharp — CPU and memory an unauthenticated
   * flood must never get near — and writes to the VPS disk, so it is capped far
   * below the general admin allowance. Editing a full menu page touches well
   * under twenty images.
   */
  UPLOAD: { name: "upload", limit: 20, windowMs: RATE_LIMIT_WINDOW_MS },

  /**
   * Password change is a second argon2 endpoint (one verify + one hash), so it
   * gets its own tight limit rather than riding the 300-request admin budget.
   */
  CHANGE_PASSWORD: {
    name: "change-password",
    limit: 10,
    windowMs: RATE_LIMIT_WINDOW_MS,
  },

  /**
   * General authenticated admin traffic, keyed by user id with address
   * fallback. Matches the reference backend's authenticated limiter.
   */
  ADMIN: { name: "admin", limit: 300, windowMs: RATE_LIMIT_WINDOW_MS },
} as const satisfies Record<string, RateLimitPolicy>;
