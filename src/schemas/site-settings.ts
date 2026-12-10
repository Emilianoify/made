import { z } from "zod";
import { FONT_KEYS } from "@/constants/fonts";
import {
  STORAGE_KEY_PATTERN,
  STORED_IMAGE_URL_PATTERN,
  UPLOAD_URL_PREFIX,
} from "@/constants/upload";
import {
  SITE_NAME_MAX_LENGTH,
  SITE_NAME_PATTERN,
  TAGLINE_MAX_LENGTH,
  WHATSAPP_MAX_DIGITS,
  WHATSAPP_MIN_DIGITS,
} from "@/constants/site-settings";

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

const siteName = z
  .string()
  .trim()
  .min(1, "El nombre no puede estar vacío")
  .max(SITE_NAME_MAX_LENGTH, `El nombre puede tener hasta ${SITE_NAME_MAX_LENGTH} caracteres`)
  .regex(SITE_NAME_PATTERN, "El nombre no puede tener saltos de línea")
  .nullable()
  .optional();

const tagline = z
  .string()
  .trim()
  .min(1, "El slogan no puede estar vacío")
  .max(TAGLINE_MAX_LENGTH, `El slogan puede tener hasta ${TAGLINE_MAX_LENGTH} caracteres`)
  .regex(SITE_NAME_PATTERN, "El slogan no puede tener saltos de línea")
  .nullable()
  .optional();

/**
 * Accepts how people write a number ("+54 9 11 3668-3319") and stores only the
 * digits: that is all `wa.me` takes, and nothing else can end up in the link.
 */
const whatsappNumber = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s\-().]/g, "").replace(/^\+/, ""))
  .refine((value) => /^\d+$/.test(value), "El teléfono solo puede tener números")
  .refine(
    (value) => value.length >= WHATSAPP_MIN_DIGITS && value.length <= WHATSAPP_MAX_DIGITS,
    `El teléfono tiene que tener entre ${WHATSAPP_MIN_DIGITS} y ${WHATSAPP_MAX_DIGITS} dígitos, con el código de país`
  )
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
    siteName,
    tagline,
    whatsappNumber,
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
