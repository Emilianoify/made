import { z } from "zod";
import { FONT_KEYS } from "@/constants/fonts";
import {
  STORAGE_KEY_PATTERN,
  STORED_IMAGE_URL_PATTERN,
  UPLOAD_URL_PREFIX,
} from "@/constants/upload";

/**
 * Strict `#rrggbb`. These values end up inside the page's styles, so nothing
 * but six hex digits may get through — no names, no `var()`, no semicolons.
 */
const hexColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color inválido")
  .transform((value) => value.toLowerCase())
  .nullable()
  .optional();

const imageUrl = z
  .string()
  .regex(STORED_IMAGE_URL_PATTERN, "URL de imagen inválida")
  .nullable()
  .optional();

const imageKey = z
  .string()
  .regex(STORAGE_KEY_PATTERN, "Identificador de imagen inválido")
  .nullable()
  .optional();

/** URL and key travel together: both present and matching, or both null. */
function imagePairMatches(url: string | null | undefined, key: string | null | undefined) {
  if (url === undefined && key === undefined) return true;
  if (url === null && key === null) return true;
  return typeof url === "string" && typeof key === "string" && url === `${UPLOAD_URL_PREFIX}/${key}`;
}

/**
 * Every field is optional (absent = leave it alone) and nullable (null = back
 * to the default), so "Restaurar" is a PATCH with every field set to null.
 */
export const updateSiteSettingsSchema = z
  .object({
    logoUrl: imageUrl,
    logoPublicId: imageKey,
    faviconUrl: imageUrl,
    faviconPublicId: imageKey,
    primaryColor: hexColor,
    accentColor: hexColor,
    backgroundColor: hexColor,
    fontKey: z.enum(FONT_KEYS).nullable().optional(),
  })
  .refine((data) => imagePairMatches(data.logoUrl, data.logoPublicId), {
    message: "Logo inválido",
    path: ["logoUrl"],
  })
  .refine((data) => imagePairMatches(data.faviconUrl, data.faviconPublicId), {
    message: "Favicon inválido",
    path: ["faviconUrl"],
  })
  // Replacing one later deletes its file, which would break the other.
  .refine((data) => !data.logoPublicId || data.logoPublicId !== data.faviconPublicId, {
    message: "El logo y el favicon tienen que ser imágenes distintas",
    path: ["faviconPublicId"],
  });

export type UpdateSiteSettingsInput = z.infer<typeof updateSiteSettingsSchema>;
