import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-guard";
import type { ApiResponse, AuthUser } from "@/types";

/**
 * Who am I.
 *
 * The dashboard needs the caller's role to stop offering actions the API will
 * refuse — a button that always answers 403 is worse than no button. This is a
 * convenience for the UI and nothing more: every route enforces its own level,
 * and hiding a link has never protected anything.
 */
export async function GET() {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  return NextResponse.json<ApiResponse<AuthUser>>({
    success: true,
    data: guard.user,
  });
}
