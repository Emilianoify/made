import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { enforceRateLimit, userOrAddressKey } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/constants/rate-limit";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, AuthUser } from "@/types";
import type { RateLimitPolicy } from "@/types/rate-limit";

export type AdminGuard =
  | { ok: true; user: AuthUser }
  | { ok: false; response: NextResponse<ApiResponse<never>> };

interface GuardOptions {
  /** Tighter budget for expensive work (uploads, password changes). */
  policy?: RateLimitPolicy;
  /** Message for the 429 only — the 401 and 403 always use their own. */
  message?: string;
}

/**
 * The shared entry gate for authenticated API routes.
 *
 * There are exactly two levels and every guarded route picks one explicitly:
 *
 *   requireAdmin()  — the owner. Anything that changes the business: the menu,
 *                     prices, hours, payment methods, images, and the revenue
 *                     figures.
 *   requireStaff()  — anyone with an account. Working a shift: reading orders
 *                     and accepting or rejecting them.
 *
 * There is no default. The permissive one is NOT called `requireAuth`, and the
 * strict one is not a flag on the permissive one, because the failure mode of
 * this file is silent: a route guarded one level too low looks completely
 * normal in review and in every test that logs in as an admin. Making both
 * names equally short and equally deliberate is the only thing standing between
 * a correct route and a quietly open one.
 */
async function guard(
  requiredRole: "ADMIN" | null,
  { policy = RATE_LIMITS.ADMIN, message = ERROR_MESSAGES.TOO_MANY_REQUESTS }: GuardOptions
): Promise<AdminGuard> {
  const user = await getAuthUser();

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json<ApiResponse<never>>(
        { success: false, error: ERROR_MESSAGES.UNAUTHORIZED },
        { status: 401 }
      ),
    };
  }

  // Authenticate, then spend budget, then authorize. The limiter runs before
  // the role check on purpose: an authenticated account probing endpoints it
  // may not touch should still burn its own allowance rather than getting an
  // unlimited supply of cheap 403s to enumerate the permission model with.
  const limited = await enforceRateLimit(
    policy,
    await userOrAddressKey(user.id),
    message
  );
  if (limited) return { ok: false, response: limited };

  if (requiredRole !== null && user.role !== requiredRole) {
    return {
      ok: false,
      response: NextResponse.json<ApiResponse<never>>(
        { success: false, error: ERROR_MESSAGES.FORBIDDEN },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}

/**
 * ADMIN only.
 *
 * `getAuthUser` re-reads the role from the database on every request and
 * rejects a token whose role no longer matches, so demoting someone takes
 * effect on their next request rather than whenever their access token happens
 * to expire.
 */
export function requireAdmin(options: GuardOptions = {}): Promise<AdminGuard> {
  return guard("ADMIN", options);
}

/** Any authenticated account, ADMIN or EMPLEADO. */
export function requireStaff(options: GuardOptions = {}): Promise<AdminGuard> {
  return guard(null, options);
}
