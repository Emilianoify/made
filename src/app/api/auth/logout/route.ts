import { NextResponse } from "next/server";
import { getAuthUser, clearAuthCookies } from "@/lib/auth";
import { incrementTokenVersion } from "@/lib/db/admin-user";
import type { ApiResponse } from "@/types";

export async function POST() {
  const user = await getAuthUser();

  if (user) {
    // Bumping tokenVersion invalidates the access token still in flight and
    // any refresh token issued for this session: getAuthUser re-checks this
    // value against the database on every authenticated request.
    await incrementTokenVersion(user.id);
  }

  await clearAuthCookies();

  return NextResponse.json<ApiResponse<null>>({
    success: true,
    data: null,
  });
}
