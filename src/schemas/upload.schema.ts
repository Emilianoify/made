import { z } from "zod";
import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  STORAGE_KEY_PATTERN,
} from "@/constants/upload";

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

/**
 * A publicId is a server-generated UUID filename. Rejecting anything else here
 * keeps path traversal from ever reaching the filesystem layer — the storage
 * module validates it a second time, on purpose.
 */
export const deleteImageSchema = z.object({
  publicId: z
    .string()
    .regex(STORAGE_KEY_PATTERN, "publicId inválido"),
});

export type DeleteImageInput = z.infer<typeof deleteImageSchema>;
