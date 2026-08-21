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

/**
 * The shared entry gate for authenticated API routes: authenticate, then spend
 * one unit of the caller's rate limit budget. Route handlers collapse to
 *
 *   const guard = await requireAdmin();
 *   if (!guard.ok) return guard.response;
 *
 * instead of repeating the 401 envelope (and, now, the limiter) in every file.
 *
 * Authentication runs first so the limit can be keyed by user id rather than by
 * address — the reference backend does the same. That ordering costs nothing
 * against a flood: `getAuthUser` rejects a missing or badly signed token before
 * it ever reaches the database.
 *
 * Pass a tighter `policy` for routes whose work is expensive (uploads,
 * password changes) rather than letting them spend the general admin budget.
 */
export async function requireAdmin(
  policy: RateLimitPolicy = RATE_LIMITS.ADMIN,
  message: string = ERROR_MESSAGES.TOO_MANY_REQUESTS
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

  const limited = await enforceRateLimit(
    policy,
    await userOrAddressKey(user.id),
    message
  );
  if (limited) return { ok: false, response: limited };

  return { ok: true, user };
}
