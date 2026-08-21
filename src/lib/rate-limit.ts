import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { rateLimitStore } from "@/lib/rate-limit-store";
import { ERROR_MESSAGES } from "@/constants/error";
import { RATE_LIMIT_UNKNOWN_KEY } from "@/constants/rate-limit";
import type { ApiResponse } from "@/types";
import type { RateLimitPolicy, RateLimitVerdict } from "@/types/rate-limit";

// ─── Client address resolution ──────────────────────────

/**
 * Whether `X-Forwarded-For` / `X-Real-IP` may be believed.
 *
 * Set `TRUST_PROXY=true` when — and only when — the app sits behind a reverse
 * proxy that rewrites those headers itself (the nginx-on-a-VPS deployment).
 * Leaving it off when the container is reachable directly stops a client from
 * inventing an address per request and walking straight past every limit.
 */
function isProxyTrusted(): boolean {
  const raw = process.env.TRUST_PROXY?.trim().toLowerCase();
  return raw === "1" || raw === "true";
}

function stripV4Mapped(value: string): string {
  return value.toLowerCase().startsWith("::ffff:") ? value.slice(7) : value;
}

/** Normalizes `[2001:db8::1]:443`, `203.0.113.5:52344` and `::ffff:10.0.0.1`. */
function normalizeAddress(raw: string): string {
  const value = raw.trim();
  if (!value) return "";

  if (value.startsWith("[")) {
    const end = value.indexOf("]");
    if (end !== -1) return stripV4Mapped(value.slice(1, end));
  }

  // Exactly one colon can only be `ipv4:port`; a bare IPv6 address has more.
  const firstColon = value.indexOf(":");
  if (firstColon !== -1 && value.indexOf(":", firstColon + 1) === -1) {
    return stripV4Mapped(value.slice(0, firstColon));
  }

  return stripV4Mapped(value);
}

/**
 * Resolves the address a rate limit should be keyed by.
 *
 * Behind nginx every socket appears to come from the proxy, so keying on the
 * connection would put every customer in one shared bucket and let a single
 * abuser throttle the whole restaurant.
 *
 * Trusted mode prefers `X-Real-IP`: nginx's standard
 * `proxy_set_header X-Real-IP $remote_addr` overwrites whatever the client
 * sent, whereas the common `X-Forwarded-For $proxy_add_x_forwarded_for` appends
 * to a client-supplied list, leaving its leftmost entry attacker-controlled.
 *
 * Untrusted mode reads the rightmost `X-Forwarded-For` entry instead. Next only
 * fills that header from the socket when it is absent (`base-server.js`:
 * `req.headers['x-forwarded-for'] ??= socket.remoteAddress`), so the rightmost
 * entry is the closest thing to the real peer that a route handler can see —
 * Next exposes no socket address of its own. This is a mitigation, not a proof:
 * a client that sends its own `X-Forwarded-For` while the app is directly
 * exposed can still choose its bucket. Running behind a proxy that rewrites the
 * header is the actual fix, which is why the deployment target is nginx.
 */
export function resolveClientAddress(headerBag: Headers): string {
  const forwardedFor = headerBag.get("x-forwarded-for");

  if (isProxyTrusted()) {
    const realIp = normalizeAddress(headerBag.get("x-real-ip") ?? "");
    if (realIp) return realIp;

    const leftmost = normalizeAddress(forwardedFor?.split(",")[0] ?? "");
    if (leftmost) return leftmost;
  } else if (forwardedFor) {
    const entries = forwardedFor.split(",");
    const rightmost = normalizeAddress(entries[entries.length - 1] ?? "");
    if (rightmost) return rightmost;
  }

  return RATE_LIMIT_UNKNOWN_KEY;
}

/** Reads the client address from the incoming request's headers. */
export async function getClientAddress(): Promise<string> {
  return resolveClientAddress(await headers());
}

/**
 * Key an authenticated limit by user id, falling back to the client address
 * when the caller is anonymous — a per-user budget must never degrade into a
 * single shared bucket for everyone who is not logged in.
 */
export async function userOrAddressKey(
  userId: string | null | undefined
): Promise<string> {
  return userId ?? (await getClientAddress());
}

// ─── Consumption ────────────────────────────────────────

/** Counts one request against `policy` for `key`. */
export function consume(
  policy: RateLimitPolicy,
  key: string
): Promise<RateLimitVerdict> {
  return rateLimitStore.consume(
    `${policy.name}:${key}`,
    policy.limit,
    policy.windowMs
  );
}

// ─── Responses ──────────────────────────────────────────

function secondsUntilReset(verdict: RateLimitVerdict): number {
  return Math.max(1, Math.ceil((verdict.resetAt - Date.now()) / 1000));
}

/** `RateLimit-*` (IETF draft) plus `Retry-After`, as the reference backend emits. */
export function rateLimitHeaders(
  verdict: RateLimitVerdict
): Record<string, string> {
  const reset = String(secondsUntilReset(verdict));
  return {
    "RateLimit-Limit": String(verdict.limit),
    "RateLimit-Remaining": String(verdict.remaining),
    "RateLimit-Reset": reset,
    "Retry-After": reset,
  };
}

export function tooManyRequestsResponse(
  verdict: RateLimitVerdict,
  message: string = ERROR_MESSAGES.TOO_MANY_REQUESTS
): NextResponse<ApiResponse<never>> {
  return NextResponse.json<ApiResponse<never>>(
    { success: false, error: message },
    { status: 429, headers: rateLimitHeaders(verdict) }
  );
}

// ─── Guards ─────────────────────────────────────────────

/**
 * Counts one request against `policy` for `key` and returns a ready-to-return
 * 429 when the budget is spent, or `null` when the request may proceed.
 */
export async function enforceRateLimit(
  policy: RateLimitPolicy,
  key: string,
  message?: string
): Promise<NextResponse<ApiResponse<never>> | null> {
  const verdict = await consume(policy, key);
  return verdict.allowed ? null : tooManyRequestsResponse(verdict, message);
}

/** `enforceRateLimit` keyed by the caller's address. */
export async function enforceAddressRateLimit(
  policy: RateLimitPolicy,
  message?: string
): Promise<NextResponse<ApiResponse<never>> | null> {
  return enforceRateLimit(policy, await getClientAddress(), message);
}
