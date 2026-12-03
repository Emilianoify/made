import { DEFAULT_FONT_KEY } from "@/constants/fonts";
import { RESTAURANT } from "@/constants/restaurant";

/** `SiteSettings` is a single row; this is its primary key. */
export const SITE_SETTINGS_ID = "default";

/** Cache tag for the settings read by the root layout. */
export const SITE_SETTINGS_TAG = "site-settings";

/**
 * What a `null` setting falls back to: the original Made brand. These three
 * colors are the inputs `src/lib/theme.ts` derives the palette from; with them
 * the stylesheet in `globals.css` is used as-is.
 */
export const DEFAULT_BRAND = {
  logoUrl: RESTAURANT.logo,
  faviconUrl: "/favicon.ico",
  primaryColor: "#2b2118",
  accentColor: "#c9943c",
  backgroundColor: "#faf5ec",
  fontKey: DEFAULT_FONT_KEY,
} as const;
