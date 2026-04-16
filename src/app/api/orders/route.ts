import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createOrderSchema } from "@/schemas/order";
import {
  findAllOrders,
  countOrders,
  createOrder,
} from "@/lib/db/order";
import { getStoreStatus } from "@/lib/schedule";
import { toNumber, toISOString } from "@/lib/serialize";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, Order, PaginatedData, OrderItem } from "@/types";

function serializeOrder(o: Awaited<ReturnType<typeof findAllOrders>>[number]): Order {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    items: o.items as unknown as OrderItem[],
    subtotal: toNumber(o.subtotal),
    discount: toNumber(o.discount),
    total: toNumber(o.total),
    customerName: o.customerName,
    createdAt: toISOString(o.createdAt),
    updatedAt: toISOString(o.updatedAt),
  };
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize")) || 20));

  const [orders, total] = await Promise.all([
    findAllOrders(page, pageSize),
    countOrders(),
  ]);

  const data: PaginatedData<Order> = {
    items: orders.map(serializeOrder),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };

  return NextResponse.json<ApiResponse<PaginatedData<Order>>>({
    success: true,
    data,
  });
}

export async function POST(request: Request) {
  // Check store is open before accepting orders
  const storeStatus = await getStoreStatus();
  if (!storeStatus.isOpen) {
    return NextResponse.json<ApiResponse<never>>(
      {
        success: false,
        error: storeStatus.reason ?? ERROR_MESSAGES.STORE_CLOSED,
      },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = createOrderSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const order = await createOrder(parsed.data);

  return NextResponse.json<ApiResponse<Order>>(
    {
      success: true,
      data: {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        items: order.items as unknown as OrderItem[],
        subtotal: toNumber(order.subtotal),
        discount: toNumber(order.discount),
        total: toNumber(order.total),
        customerName: order.customerName,
        createdAt: toISOString(order.createdAt),
        updatedAt: toISOString(order.updatedAt),
      },
    },
    { status: 201 }
  );
}
