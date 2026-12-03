import { NextResponse } from "next/server";
import {
  countOrdersCreatedBetween,
  countPendingOrders,
  findRecentPendingOrders,
  sumAcceptedOrderTotals,
} from "@/lib/db/order";
import { requireStaff } from "@/lib/api-guard";
import { dashboardPeriod } from "@/lib/dashboard-period";
import { toISOString, toNumber } from "@/lib/serialize";
import type {
  AdminDashboardSummary,
  ApiResponse,
  DashboardSummary,
  StaffDashboardSummary,
} from "@/types";

const RECENT_PENDING_LIMIT = 5;

/**
 * Open to staff, but money is the owner's (see api-guard). The EMPLEADO copy is
 * built without the money fields rather than with them blanked, and the sales
 * queries never run for it.
 */
export async function GET() {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  const { today, thisMonth, lastMonth } = dashboardPeriod(new Date());

  const [pendingOrders, ordersToday, acceptedToday, pending] = await Promise.all([
    countPendingOrders(),
    countOrdersCreatedBetween(today),
    countOrdersCreatedBetween(today, "ACCEPTED"),
    findRecentPendingOrders(RECENT_PENDING_LIMIT),
  ]);

  if (guard.user.role !== "ADMIN") {
    const summary: StaffDashboardSummary = {
      pendingOrders,
      ordersToday,
      acceptedToday,
      recentPending: pending.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        createdAt: toISOString(order.createdAt),
      })),
    };

    return NextResponse.json<ApiResponse<DashboardSummary>>({ success: true, data: summary });
  }

  const [thisMonthSum, lastMonthSum] = await Promise.all([
    sumAcceptedOrderTotals(thisMonth),
    sumAcceptedOrderTotals(lastMonth),
  ]);

  const salesThisMonth = thisMonthSum ? toNumber(thisMonthSum) : 0;
  const salesLastMonth = lastMonthSum ? toNumber(lastMonthSum) : 0;

  const summary: AdminDashboardSummary = {
    salesThisMonth,
    salesLastMonth,
    salesChangePct:
      salesLastMonth === 0 ? null : ((salesThisMonth - salesLastMonth) / salesLastMonth) * 100,
    pendingOrders,
    ordersToday,
    acceptedToday,
    recentPending: pending.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      total: toNumber(order.total),
      createdAt: toISOString(order.createdAt),
    })),
  };

  return NextResponse.json<ApiResponse<DashboardSummary>>({ success: true, data: summary });
}
