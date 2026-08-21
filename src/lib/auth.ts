import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import {
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_EXPIRY,
  ACCESS_TOKEN_MAX_AGE,
  ARGON2_MEMORY_COST,
  ARGON2_PARALLELISM,
  ARGON2_TIME_COST,
  JWT_SECRET_MIN_LENGTH,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_EXPIRY,
  REFRESH_TOKEN_MAX_AGE,
} from "@/constants/auth";
import { ERROR_MESSAGES } from "@/constants/error";
import { findAdminById } from "@/lib/db/admin-user";
import type {
  AccessTokenPayload,
  AuthUser,
  RefreshTokenPayload,
} from "@/types/auth";
import type { Role } from "@/generated/prisma/client";

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: ARGON2_MEMORY_COST,
  timeCost: ARGON2_TIME_COST,
  parallelism: ARGON2_PARALLELISM,
} as const;

// A hash computed once at module load, verified whenever the login lookup
// misses a user. Keeps the login response time constant whether or not the
// email exists, preventing account-enumeration via timing.
const DUMMY_HASH_PROMISE = argon2.hash("timing-equalizer", ARGON2_OPTIONS);

/**
 * Loads and validates both signing secrets together.
 *
 * They are read here rather than at module load on purpose: a container is
 * built without secrets, and a top-level throw would fail `next build` instead
 * of the request that actually needs them.
 *
 * The two MUST differ. Splitting them is what stops a refresh token from being
 * accepted wherever an access token is: same secret, same algorithm, and the
 * only thing left distinguishing the two is a payload field. A stolen refresh
 * token — which lives seven days instead of fifteen minutes — would then
 * authenticate requests directly. Length alone cannot catch that, so it is
 * checked explicitly.
 */
function getJwtSecrets(): { access: string; refresh: string } {
  const access = process.env.JWT_SECRET;
  if (!access) {
    throw new Error(ERROR_MESSAGES.JWT_SECRET_NOT_SET);
  }
  if (access.length < JWT_SECRET_MIN_LENGTH) {
    throw new Error(ERROR_MESSAGES.JWT_SECRET_TOO_SHORT);
  }

  const refresh = process.env.JWT_REFRESH_SECRET;
  if (!refresh) {
    throw new Error(ERROR_MESSAGES.JWT_REFRESH_SECRET_NOT_SET);
  }
  if (refresh.length < JWT_SECRET_MIN_LENGTH) {
    throw new Error(ERROR_MESSAGES.JWT_REFRESH_SECRET_TOO_SHORT);
  }

  if (access === refresh) {
    throw new Error(ERROR_MESSAGES.JWT_SECRETS_IDENTICAL);
  }

  return { access, refresh };
}

function getJwtSecret(): string {
  return getJwtSecrets().access;
}

function getJwtRefreshSecret(): string {
  return getJwtSecrets().refresh;
}

// ─── Password ───────────────────────────────────────────

export async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, ARGON2_OPTIONS);
}

export async function verifyPassword(
  plain: string,
  hash: string
): Promise<boolean> {
  return argon2.verify(hash, plain);
}

// Verifies `plain` against the module-level dummy hash. Callers use this to
// equalize login response time when no user was found for the given email.
export async function verifyDummyPassword(plain: string): Promise<void> {
  await argon2.verify(await DUMMY_HASH_PROMISE, plain);
}

// ─── Tokens ─────────────────────────────────────────────

export function signAccessToken(user: {
  id: string;
  email: string;
  role: Role;
  tokenVersion: number;
}): string {
  const payload: AccessTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion,
  };
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: ACCESS_TOKEN_EXPIRY,
    algorithm: "HS256",
  });
}

export function signRefreshToken(user: {
  id: string;
  tokenVersion: number;
}): string {
  const payload: RefreshTokenPayload = {
    sub: user.id,
    tokenVersion: user.tokenVersion,
  };
  return jwt.sign(payload, getJwtRefreshSecret(), {
    expiresIn: REFRESH_TOKEN_EXPIRY,
    algorithm: "HS256",
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    return jwt.verify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    }) as AccessTokenPayload;
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): RefreshTokenPayload | null {
  try {
    return jwt.verify(token, getJwtRefreshSecret(), {
      algorithms: ["HS256"],
    }) as RefreshTokenPayload;
  } catch {
    return null;
  }
}

// ─── Cookies ────────────────────────────────────────────

export async function setAuthCookies(
  accessToken: string,
  refreshToken: string
): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.set(ACCESS_TOKEN_COOKIE, accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });

  cookieStore.set(REFRESH_TOKEN_COOKIE, refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
}

export async function clearAuthCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ACCESS_TOKEN_COOKIE);
  cookieStore.delete(REFRESH_TOKEN_COOKIE);
}

// ─── Session helper (for API routes) ────────────────────

export async function getAuthUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  if (!token) return null;

  const payload = verifyAccessToken(token);
  if (!payload) return null;

  // A valid signature is not enough. tokenVersion and role are re-checked
  // against the database so logout, password changes and role changes take
  // effect immediately, instead of lingering until the access token expires.
  const user = await findAdminById(payload.sub);
  if (
    !user ||
    user.tokenVersion !== payload.tokenVersion ||
    user.role !== payload.role
  ) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    role: user.role,
  };
}
