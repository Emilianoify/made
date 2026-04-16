import { prisma } from "@/lib/prisma";
import type { OrderStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import type { OrderItem } from "@/types/order";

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
