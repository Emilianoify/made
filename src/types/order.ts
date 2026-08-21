import type { OrderStatus } from "@/generated/prisma/enums";

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  discount: number;
  finalPrice: number;
  qty: number;
}

export interface Order {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  customerName: string | null;
  createdAt: string;
  updatedAt: string;
}
