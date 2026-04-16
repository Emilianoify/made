import { NextResponse } from "next/server";
import { getOrderStats } from "@/lib/db/order";
import { getAuthUser } from "@/lib/auth";
import { toNumber } from "@/lib/serialize";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, OrderStats } from "@/types";

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.UNAUTHORIZED },
      { status: 401 }
    );
  }

  const raw = await getOrderStats();

  const groups = raw.map((g) => ({
    status: g.status,
    count: g._count.id,
    total: g._sum.total ? toNumber(g._sum.total) : 0,
  }));

  const totalOrders = groups.reduce((sum, g) => sum + g.count, 0);
  const totalRevenue = groups.reduce((sum, g) => sum + g.total, 0);

  const stats: OrderStats = { groups, totalOrders, totalRevenue };

  return NextResponse.json<ApiResponse<OrderStats>>({
    success: true,
    data: stats,
  });
}
