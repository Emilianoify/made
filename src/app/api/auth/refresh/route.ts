import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  verifyRefreshToken,
  signAccessToken,
  signRefreshToken,
  setAuthCookies,
  clearAuthCookies,
} from "@/lib/auth";
import {
  findAdminById,
  rotateTokenVersion,
  revokeIfTokenVersionChanged,
} from "@/lib/db/admin-user";
import { enforceAddressRateLimit } from "@/lib/rate-limit";
import { REFRESH_TOKEN_COOKIE } from "@/constants/auth";
import { RATE_LIMITS } from "@/constants/rate-limit";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, AuthUser } from "@/types";

export async function POST() {
  const limited = await enforceAddressRateLimit(RATE_LIMITS.REFRESH);
  if (limited) return limited;

  const cookieStore = await cookies();
  const token = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;

  if (!token) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.REFRESH_TOKEN_NOT_FOUND },
      { status: 401 }
    );
  }

  const payload = verifyRefreshToken(token);
  if (!payload) {
    await clearAuthCookies();
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.REFRESH_TOKEN_INVALID },
      { status: 401 }
    );
  }

  const user = await findAdminById(payload.sub);
  if (!user) {
    await clearAuthCookies();
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.SESSION_INVALID },
      { status: 401 }
    );
  }

  // The token's embedded version no longer matches the stored one: either
  // it was already redeemed (reuse/replay of a stolen token) or the user's
  // sessions were revoked (logout/password change). Bump the version again
  // so any other token derived from this stale chain is also invalidated.
  if (payload.tokenVersion !== user.tokenVersion) {
    await revokeIfTokenVersionChanged(user.id, payload.tokenVersion);
    await clearAuthCookies();
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.SESSION_INVALID },
      { status: 401 }
    );
  }

  // Compare-and-swap rotation: only one concurrent refresh can win the race
  // for a given tokenVersion.
  const nextVersion = await rotateTokenVersion(user.id, payload.tokenVersion);
  if (nextVersion === null) {
    await revokeIfTokenVersionChanged(user.id, payload.tokenVersion);
    await clearAuthCookies();
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.SESSION_INVALID },
      { status: 401 }
    );
  }

  const rotatedUser = { ...user, tokenVersion: nextVersion };
  const newAccessToken = signAccessToken(rotatedUser);
  const newRefreshToken = signRefreshToken(rotatedUser);

  await setAuthCookies(newAccessToken, newRefreshToken);

  const authUser: AuthUser = {
    id: user.id,
    email: user.email,
    role: user.role,
  };

  return NextResponse.json<ApiResponse<AuthUser>>({
    success: true,
    data: authUser,
  });
}
