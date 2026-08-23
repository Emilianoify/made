import { NextResponse } from "next/server";
import { bulkUpdateOrderStatusSchema } from "@/schemas/order";
import { bulkUpdateOrderStatus } from "@/lib/db/order";
import { requireStaff } from "@/lib/api-guard";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse } from "@/types";

export async function PATCH(request: Request) {
  // Same authority as accepting one order at a time — see /api/orders/[id].
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  const body = await request.json();
  const parsed = bulkUpdateOrderStatusSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const result = await bulkUpdateOrderStatus(parsed.data.ids, parsed.data.status);

  return NextResponse.json<ApiResponse<{ count: number }>>({
    success: true,
    data: { count: result.count },
  });
}
