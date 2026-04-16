import { z } from "zod";

export const createProductSchema = z.object({
  categoryId: z.string().min(1, "Categoría requerida"),
  name: z.string().min(1, "Nombre requerido"),
  description: z.string().optional(),
  price: z.number().positive("Precio debe ser mayor a 0"),
  discount: z
    .number()
    .int()
    .min(0, "Descuento mínimo 0%")
    .max(100, "Descuento máximo 100%")
    .optional(),
  imageUrl: z.url("URL de imagen inválida").optional(),
  imagePublicId: z.string().optional(),
  active: z.boolean().optional(),
  order: z.number().int().nonnegative().optional(),
});

export const updateProductSchema = createProductSchema.partial();
