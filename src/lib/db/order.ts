import { prisma } from "@/lib/prisma";
import type { OrderStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import type { OrderItem } from "@/types/order";
import type { DateRange } from "@/lib/dashboard-period";

export function findAllOrders(page: number, pageSize: number) {
  const skip = (page - 1) * pageSize;
  return prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    skip,
    take: pageSize,
  });
}

export function countOrders() {
  return prisma.order.count();
}

export function findOrderById(id: string) {
  return prisma.order.findUnique({ where: { id } });
}

export function createOrder(data: {
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  customerName?: string;
}) {
  return prisma.order.create({
    data: {
      items: data.items as unknown as Prisma.InputJsonValue,
      subtotal: data.subtotal,
      discount: data.discount,
      total: data.total,
      customerName: data.customerName,
    },
  });
}

export function updateOrderStatus(id: string, status: OrderStatus) {
  return prisma.order.update({
    where: { id },
    data: { status },
  });
}

export function bulkUpdateOrderStatus(ids: string[], status: OrderStatus) {
  return prisma.order.updateMany({
    where: { id: { in: ids } },
    data: { status },
  });
}

export function getOrderStats() {
  return prisma.order.groupBy({
    by: ["status"],
    _count: { id: true },
    _sum: { total: true },
  });
}

export function countPendingOrders() {
  return prisma.order.count({ where: { status: "PENDING" } });
}

export function countOrdersCreatedBetween(range: DateRange, status?: OrderStatus) {
  return prisma.order.count({
    where: { status, createdAt: { gte: range.from, lt: range.to } },
  });
}

/** Revenue counts accepted orders only. Null when there were none. */
export async function sumAcceptedOrderTotals(range: DateRange) {
  const result = await prisma.order.aggregate({
    where: { status: "ACCEPTED", createdAt: { gte: range.from, lt: range.to } },
    _sum: { total: true },
  });
  return result._sum.total;
}

export function findRecentPendingOrders(take: number) {
  return prisma.order.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, orderNumber: true, customerName: true, total: true, createdAt: true },
  });
}
