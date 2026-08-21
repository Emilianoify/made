import { NextResponse } from "next/server";
import { loginSchema } from "@/schemas/auth";
import { findAdminByEmail } from "@/lib/db/admin-user";
import {
  verifyPassword,
  verifyDummyPassword,
  signAccessToken,
  signRefreshToken,
  setAuthCookies,
} from "@/lib/auth";
import {
  enforceAddressRateLimit,
  enforceRateLimit,
} from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/constants/rate-limit";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, AuthUser } from "@/types";

export async function POST(request: Request) {
  // Rate limited before the body is even read: every attempt that gets past
  // here costs an argon2 hash (64 MB + CPU), whether the email exists or not,
  // because the miss branch below deliberately burns the same work.
  const addressLimited = await enforceAddressRateLimit(
    RATE_LIMITS.LOGIN,
    ERROR_MESSAGES.TOO_MANY_LOGIN_ATTEMPTS
  );
  if (addressLimited) return addressLimited;

  // Address-independent backstop, so an attacker who can vary the forwarded
  // address still cannot pull unbounded argon2 work out of the container.
  const globalLimited = await enforceRateLimit(
    RATE_LIMITS.LOGIN_GLOBAL,
    "all",
    ERROR_MESSAGES.TOO_MANY_LOGIN_ATTEMPTS
  );
  if (globalLimited) return globalLimited;

  const body = await request.json();
  const parsed = loginSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { email, password } = parsed.data;
  const user = await findAdminByEmail(email);

  if (!user) {
    // Equalize response time with the "wrong password" branch below so a
    // nonexistent email can't be distinguished by timing.
    await verifyDummyPassword(password);
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_CREDENTIALS },
      { status: 401 }
    );
  }

  const validPassword = await verifyPassword(password, user.passwordHash);
  if (!validPassword) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_CREDENTIALS },
      { status: 401 }
    );
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  await setAuthCookies(accessToken, refreshToken);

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
