/**
 * The curated font list the admin can pick from.
 *
 * A closed list rather than any Google Font by name: each entry is loaded at
 * build time through `next/font` (see `src/lib/fonts.ts`), so it is self-hosted,
 * needs no request to Google at runtime and causes no layout shift. The key is
 * what gets stored; it never reaches the page as free text.
 */
export const FONT_OPTIONS = [
  { key: "geist", label: "Geist" },
  { key: "inter", label: "Inter" },
  { key: "dm-sans", label: "DM Sans" },
  { key: "poppins", label: "Poppins" },
  { key: "nunito", label: "Nunito" },
  { key: "lora", label: "Lora" },
  { key: "playfair-display", label: "Playfair Display" },
] as const;

export type FontKey = (typeof FONT_OPTIONS)[number]["key"];

export const FONT_KEYS = FONT_OPTIONS.map((f) => f.key) as [FontKey, ...FontKey[]];

export const DEFAULT_FONT_KEY: FontKey = "geist";
