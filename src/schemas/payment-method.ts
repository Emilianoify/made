import { z } from "zod";

export const createPaymentMethodSchema = z.object({
  name: z.string().min(1, "Nombre requerido"),
  active: z.boolean().optional(),
});

export const updatePaymentMethodSchema = createPaymentMethodSchema.partial();
