import { NextResponse } from "next/server";
import { getAuthUser, clearAuthCookies } from "@/lib/auth";
import { updateRefreshToken } from "@/lib/db/admin-user";
import type { ApiResponse } from "@/types";

export async function POST() {
  const user = await getAuthUser();

  if (user) {
    await updateRefreshToken(user.id, null);
  }

  await clearAuthCookies();

  return NextResponse.json<ApiResponse<null>>({
    success: true,
    data: null,
  });
}
