import { DEFAULT_FONT_KEY } from "@/constants/fonts";
import { RESTAURANT } from "@/constants/restaurant";

/** `SiteSettings` is a single row; this is its primary key. */
export const SITE_SETTINGS_ID = "default";

/** Cache tag for the settings read by the root layout. */
export const SITE_SETTINGS_TAG = "site-settings";

/** Longest site name the navbar and sidebar can still show on one line. */
export const SITE_NAME_MAX_LENGTH = 40;

/** Longest tagline the navbar can still show on one line (it is uppercase and letter-spaced). */
export const TAGLINE_MAX_LENGTH = 30;

/** Digits of an international number, country code included (E.164 allows 15). */
export const WHATSAPP_MIN_DIGITS = 8;
export const WHATSAPP_MAX_DIGITS = 15;

/** Printable text only: the name is shown on one line and in the tab title. */
export const SITE_NAME_PATTERN = /^[^\p{Cc}]+$/u;

/**
 * What a `null` setting falls back to: the original Made brand. These three
 * colors are the inputs `src/lib/theme.ts` derives the palette from; with them
 * the stylesheet in `globals.css` is used as-is.
 */
export const DEFAULT_BRAND = {
  siteName: RESTAURANT.name,
  tagline: "Hecho por nosotros",
  whatsappNumber: RESTAURANT.whatsappNumber,
  logoUrl: RESTAURANT.logo,
  faviconUrl: "/favicon.ico",
  primaryColor: "#2b2118",
  accentColor: "#c9943c",
  backgroundColor: "#faf5ec",
  fontKey: DEFAULT_FONT_KEY,
} as const;
