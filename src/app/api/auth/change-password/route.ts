import { NextResponse } from "next/server";
import { changePasswordSchema } from "@/schemas/auth";
import {
  findAdminById,
  updatePasswordAndIncrementTokenVersion,
} from "@/lib/db/admin-user";
import { verifyPassword, hashPassword } from "@/lib/auth";
import { requireAdmin } from "@/lib/api-guard";
import { RATE_LIMITS } from "@/constants/rate-limit";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse } from "@/types";

export async function POST(request: Request) {
  // Tighter than the general admin budget: this endpoint runs an argon2 verify
  // and an argon2 hash, so it is the second-most expensive route in the app.
  const guard = await requireAdmin(RATE_LIMITS.CHANGE_PASSWORD);
  if (!guard.ok) return guard.response;
  const user = guard.user;

  const body = await request.json();
  const parsed = changePasswordSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const admin = await findAdminById(user.id);
  if (!admin) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.USER_NOT_FOUND },
      { status: 404 }
    );
  }

  const validCurrent = await verifyPassword(
    parsed.data.currentPassword,
    admin.passwordHash
  );
  if (!validCurrent) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.WRONG_PASSWORD },
      { status: 401 }
    );
  }

  const samePassword = await verifyPassword(
    parsed.data.newPassword,
    admin.passwordHash
  );
  if (samePassword) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.PASSWORD_SAME },
      { status: 400 }
    );
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  // Increments tokenVersion, which revokes every access/refresh token
  // issued before this change.
  await updatePasswordAndIncrementTokenVersion(user.id, newHash);

  return NextResponse.json<ApiResponse<null>>({
    success: true,
    data: null,
  });
}
