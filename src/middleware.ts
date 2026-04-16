import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  PROTECTED_ROUTES,
  AUTH_ROUTES,
} from "@/constants/auth";
import { ERROR_MESSAGES } from "@/constants/error";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(ERROR_MESSAGES.JWT_SECRET_NOT_SET);
  }
  return new TextEncoder().encode(secret);
}

async function verifyToken(token: string): Promise<boolean> {
  try {
    await jwtVerify(token, getJwtSecret());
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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  const hasValidAccess = accessToken ? await verifyToken(accessToken) : false;
  const hasValidRefresh = refreshToken
    ? await verifyToken(refreshToken)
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
