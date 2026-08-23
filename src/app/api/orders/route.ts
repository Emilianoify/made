import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createOrderSchema } from "@/schemas/order";
import {
  findAllOrders,
  countOrders,
  createOrder,
} from "@/lib/db/order";
import { findProductsByIds } from "@/lib/db/product";
import { requireStaff } from "@/lib/api-guard";
import { enforceAddressRateLimit } from "@/lib/rate-limit";
import { getStoreStatus } from "@/lib/schedule";
import { toNumber, toISOString } from "@/lib/serialize";
import { RATE_LIMITS } from "@/constants/rate-limit";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, Order, PaginatedData, OrderItem } from "@/types";

const PRICE_EPSILON = 0.01;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function isMismatch(a: number, b: number): boolean {
  return Math.abs(a - b) >= PRICE_EPSILON;
}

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
  // Staff: reading the order queue is the job. The aggregated revenue in
  // /api/orders/stats stays admin-only.
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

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
  // Public, unauthenticated endpoint: cap it per client address before any
  // database work so order spam cannot fill the orders table (and the
  // kitchen's WhatsApp) unattended.
  const limited = await enforceAddressRateLimit(
    RATE_LIMITS.ORDER_CREATE,
    ERROR_MESSAGES.TOO_MANY_ORDERS
  );
  if (limited) return limited;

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

  // Never trust client-supplied pricing: recompute every item and the order
  // totals from the database and reject on any mismatch instead of silently
  // correcting. This covers both stale-cart races and deliberate tampering.
  const productIds = [...new Set(parsed.data.items.map((i) => i.productId))];
  const products = await findProductsByIds(productIds);
  const productsById = new Map(products.map((p) => [p.id, p]));

  let priceMismatch = false;
  const recomputedItems: OrderItem[] = [];
  let subtotal = 0;
  let discount = 0;

  for (const item of parsed.data.items) {
    const product = productsById.get(item.productId);

    if (!product || !product.active) {
      priceMismatch = true;
      break;
    }

    const dbPrice = round2(toNumber(product.price));
    const dbDiscount = product.discount ?? 0;
    const dbFinalPrice = round2(dbPrice - (dbPrice * dbDiscount) / 100);

    if (
      isMismatch(item.price, dbPrice) ||
      item.discount !== dbDiscount ||
      isMismatch(item.finalPrice, dbFinalPrice)
    ) {
      priceMismatch = true;
      break;
    }

    subtotal += dbPrice * item.qty;
    discount += (dbPrice - dbFinalPrice) * item.qty;

    recomputedItems.push({
      productId: item.productId,
      name: product.name,
      price: dbPrice,
      discount: dbDiscount,
      finalPrice: dbFinalPrice,
      qty: item.qty,
    });
  }

  subtotal = round2(subtotal);
  discount = round2(discount);
  const total = round2(subtotal - discount);

  if (
    priceMismatch ||
    isMismatch(subtotal, parsed.data.subtotal) ||
    isMismatch(discount, parsed.data.discount) ||
    isMismatch(total, parsed.data.total)
  ) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.ORDER_PRICE_MISMATCH },
      { status: 409 }
    );
  }

  const order = await createOrder({
    items: recomputedItems,
    subtotal,
    discount,
    total,
    customerName: parsed.data.customerName,
  });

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
