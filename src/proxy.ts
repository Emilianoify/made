import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import {
  ACCESS_TOKEN_COOKIE,
  JWT_SECRET_MIN_LENGTH,
  REFRESH_TOKEN_COOKIE,
  PROTECTED_ROUTES,
  AUTH_ROUTES,
  ADMIN_ONLY_ROUTES,
} from "@/constants/auth";
import { ERROR_MESSAGES } from "@/constants/error";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(ERROR_MESSAGES.JWT_SECRET_NOT_SET);
  }
  if (secret.length < JWT_SECRET_MIN_LENGTH) {
    throw new Error(ERROR_MESSAGES.JWT_SECRET_TOO_SHORT);
  }
  return new TextEncoder().encode(secret);
}

function getJwtRefreshSecret(): Uint8Array {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) {
    throw new Error(ERROR_MESSAGES.JWT_REFRESH_SECRET_NOT_SET);
  }
  if (secret.length < JWT_SECRET_MIN_LENGTH) {
    throw new Error(ERROR_MESSAGES.JWT_REFRESH_SECRET_TOO_SHORT);
  }
  return new TextEncoder().encode(secret);
}

/**
 * Returns the token's role claim, or null if the token does not verify.
 *
 * The claim is used for NAVIGATION ONLY — which dashboard URL you land on.
 * It is not re-checked against the database here, and it must never be treated
 * as authorization: the API routes call `getAuthUser`, which reloads the user
 * and rejects a token whose role has since changed. Doing that lookup at the
 * edge would put a database round trip in front of every page request to save
 * nothing, because the API is already the gate.
 */
async function readAccessRole(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

function isAdminOnlyRoute(pathname: string): boolean {
  return ADMIN_ONLY_ROUTES.some((route) => pathname.startsWith(route));
}

async function verifyRefreshToken(token: string): Promise<boolean> {
  try {
    await jwtVerify(token, getJwtRefreshSecret(), { algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}

function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_ROUTES.some((route) => pathname.startsWith(route));
}

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((route) => pathname.startsWith(route));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  const role = accessToken ? await readAccessRole(accessToken) : null;
  const hasValidAccess = role !== null;
  const hasValidRefresh = refreshToken
    ? await verifyRefreshToken(refreshToken)
    : false;

  // Protected route — no valid tokens → redirect to login
  if (isProtectedRoute(pathname)) {
    if (!hasValidAccess && !hasValidRefresh) {
      const loginUrl = new URL("/login", request.url);
      return NextResponse.redirect(loginUrl);
    }

    // Access expired but refresh valid → let request through
    // The API layer or a client-side hook will handle token refresh
    if (!hasValidAccess && hasValidRefresh) {
      return NextResponse.next();
    }

    // Signed in, but this section is not theirs. Land on the order queue
    // rather than /dashboard, which would redirect straight back into a
    // section they cannot open.
    if (hasValidAccess && role !== "ADMIN" && isAdminOnlyRoute(pathname)) {
      return NextResponse.redirect(new URL("/dashboard/orders", request.url));
    }
  }

  // Auth route (login) — already authenticated → redirect to dashboard
  if (isAuthRoute(pathname) && hasValidAccess) {
    const dashboardUrl = new URL("/dashboard", request.url);
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
};
