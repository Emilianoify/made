import { z } from "zod";
import {
  STORAGE_KEY_PATTERN,
  STORED_IMAGE_URL_PATTERN,
} from "@/constants/upload";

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
  // Not `z.url()`: images are served from this origin as `/uploads/<uuid>.webp`,
  // and a relative path is not a valid absolute URL. Matching the exact shape
  // the upload endpoint returns is also stricter than a URL check, since it
  // rejects a product pointed at an arbitrary external host.
  //
  // `nullable` is load-bearing, not decoration. An omitted key means "leave the
  // image alone", so removing an image has to send an explicit null — otherwise
  // JSON.stringify drops the field, the record keeps pointing at an image the
  // form just dropped, and the file gets deleted out from under it.
  imageUrl: z
    .string()
    .regex(STORED_IMAGE_URL_PATTERN, "URL de imagen inválida")
    .nullable()
    .optional(),
  imagePublicId: z
    .string()
    .regex(STORAGE_KEY_PATTERN, "Identificador de imagen inválido")
    .nullable()
    .optional(),
  active: z.boolean().optional(),
  order: z.number().int().nonnegative().optional(),
});

export const updateProductSchema = createProductSchema.partial();
