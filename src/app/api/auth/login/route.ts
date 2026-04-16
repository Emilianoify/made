import { NextResponse } from "next/server";
import { loginSchema } from "@/schemas/auth";
import { findAdminByEmail, updateRefreshToken } from "@/lib/db/admin-user";
import {
  verifyPassword,
  signAccessToken,
  signRefreshToken,
  setAuthCookies,
} from "@/lib/auth";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, AuthUser } from "@/types";

export async function POST(request: Request) {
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

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_CREDENTIALS },
      { status: 401 }
    );
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user.id);

  await updateRefreshToken(user.id, refreshToken);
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
