import { z } from "zod";

export const orderItemSchema = z.object({
  productId: z.string().min(1),
  name: z.string().min(1),
  price: z.number().nonnegative(),
  discount: z.number().int().min(0).max(100),
  finalPrice: z.number().nonnegative(),
  qty: z.number().int().positive("Cantidad debe ser al menos 1"),
});

export const createOrderSchema = z.object({
  items: z.array(orderItemSchema).min(1, "El pedido debe tener al menos un producto"),
  subtotal: z.number().nonnegative(),
  discount: z.number().nonnegative(),
  total: z.number().nonnegative(),
  customerName: z.string().optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(["ACCEPTED", "REJECTED"]),
});

export const bulkUpdateOrderStatusSchema = z.object({
  ids: z.array(z.string().min(1)).min(1, "Seleccioná al menos un pedido"),
  status: z.enum(["ACCEPTED", "REJECTED"]),
});
