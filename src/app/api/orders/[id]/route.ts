import { NextResponse } from "next/server";
import { updateOrderStatusSchema } from "@/schemas/order";
import { findOrderById, updateOrderStatus } from "@/lib/db/order";
import { requireStaff } from "@/lib/api-guard";
import { toNumber, toISOString } from "@/lib/serialize";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, Order, OrderItem } from "@/types";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  // Accepting and rejecting orders is the shift's actual work, so staff, not
  // admin. The revenue figures in /api/orders/stats are not.
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const existing = await findOrderById(id);
  if (!existing) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.ORDER_NOT_FOUND },
      { status: 404 }
    );
  }

  const body = await request.json();
  const parsed = updateOrderStatusSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const updated = await updateOrderStatus(id, parsed.data.status);

  return NextResponse.json<ApiResponse<Order>>({
    success: true,
    data: {
      id: updated.id,
      orderNumber: updated.orderNumber,
      status: updated.status,
      items: updated.items as unknown as OrderItem[],
      subtotal: toNumber(updated.subtotal),
      discount: toNumber(updated.discount),
      total: toNumber(updated.total),
      customerName: updated.customerName,
      createdAt: toISOString(updated.createdAt),
      updatedAt: toISOString(updated.updatedAt),
    },
  });
}
