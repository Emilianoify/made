import { NextResponse } from "next/server";
import { getOrderStats } from "@/lib/db/order";
import { requireAdmin } from "@/lib/api-guard";
import { toNumber } from "@/lib/serialize";
import type { ApiResponse, OrderStats } from "@/types";

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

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
