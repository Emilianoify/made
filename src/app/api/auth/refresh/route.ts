import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  verifyRefreshToken,
  signAccessToken,
  signRefreshToken,
  setAuthCookies,
  clearAuthCookies,
} from "@/lib/auth";
import { findAdminById, updateRefreshToken } from "@/lib/db/admin-user";
import { REFRESH_TOKEN_COOKIE } from "@/constants/auth";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, AuthUser } from "@/types";

export async function POST() {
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
  if (!user || user.refreshToken !== token) {
    await clearAuthCookies();
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.SESSION_INVALID },
      { status: 401 }
    );
  }

  // Rotate both tokens
  const newAccessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user.id);

  await updateRefreshToken(user.id, newRefreshToken);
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
