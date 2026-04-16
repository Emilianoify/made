import { NextResponse } from "next/server";
import { changePasswordSchema } from "@/schemas/auth";
import { findAdminById, updatePasswordHash } from "@/lib/db/admin-user";
import { getAuthUser, verifyPassword, hashPassword } from "@/lib/auth";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse } from "@/types";

export async function POST(request: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.UNAUTHORIZED },
      { status: 401 }
    );
  }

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

  if (!verifyPassword(parsed.data.currentPassword, admin.passwordHash)) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.WRONG_PASSWORD },
      { status: 401 }
    );
  }

  const newHash = hashPassword(parsed.data.newPassword);
  await updatePasswordHash(user.id, newHash);

  return NextResponse.json<ApiResponse<null>>({
    success: true,
    data: null,
  });
}
