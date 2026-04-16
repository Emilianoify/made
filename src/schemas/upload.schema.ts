import { z } from "zod";
import { ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES } from "@/constants/upload";

// Both schemas live here — they are two sides of the same upload domain.

export const uploadFileSchema = z
  .instanceof(File)
  .refine((f) => f.size > 0, "El archivo está vacío")
  .refine(
    (f) => f.size <= MAX_FILE_SIZE_BYTES,
    `El archivo supera el límite de 10 MB`
  )
  .refine(
    (f) => (ALLOWED_MIME_TYPES as readonly string[]).includes(f.type),
    "Tipo de archivo no permitido. Usá JPG, PNG o WebP"
  );

export const deleteImageSchema = z.object({
  publicId: z.string().min(1, "publicId requerido"),
});

export type DeleteImageInput = z.infer<typeof deleteImageSchema>;
