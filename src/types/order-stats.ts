import type { OrderStatus } from "@/generated/prisma/enums";

export interface OrderStatGroup {
  status: OrderStatus;
  count: number;
  total: number;
}

export interface OrderStats {
  groups: OrderStatGroup[];
  totalOrders: number;
  totalRevenue: number;
}
