/**
 * Brand palette derivation.
 *
 * The admin picks three colors — principal, acento, fondo — and everything
 * else in `globals.css` is derived from them here. Every text pair is pushed
 * toward black or white until it clears WCAG AA (4.5:1), and field/focus
 * boundaries until they clear 3:1, so no combination the admin picks can make
 * the menu unreadable. The chosen colors themselves are kept as the brand
 * fills; only the colors drawn ON them move.
 *
 * Pure and dependency-free: it runs on the server for the layout and in the
 * browser for the settings preview.
 */
import { DEFAULT_BRAND, SITE_NAME_MAX_LENGTH, SITE_NAME_PATTERN, TAGLINE_MAX_LENGTH, WHATSAPP_MAX_DIGITS, WHATSAPP_MIN_DIGITS } from "@/constants/site-settings";
import { FONT_KEYS, type FontKey } from "@/constants/fonts";
import { STORED_IMAGE_URL_PATTERN } from "@/constants/upload";
import type { Brand, SiteSettings } from "@/types/site-settings";

export interface BrandColors {
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
}

export type ThemeTokens = Record<string, string>;

const HEX_COLOR = /^#[0-9a-f]{6}$/;
const BLACK = "#000000";
const WHITE = "#ffffff";

/** Fixed status hues from the original palette, adjusted for contrast only. */
const DESTRUCTIVE = "#b3382c";
const SUCCESS = "#4a7c3f";

// ─── Color math ──────────────────────────────────────────

function toRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b]
    .map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0"))
    .join("")}`;
}

/** `amount` of `b` mixed into `a` (0 = a, 1 = b). */
function mix(a: string, b: string, amount: number): string {
  const ca = toRgb(a);
  const cb = toRgb(b);
  return toHex([0, 1, 2].map((i) => ca[i] + (cb[i] - ca[i]) * amount) as [number, number, number]);
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const minContrast = (color: string, grounds: string[]) =>
  Math.min(...grounds.map((g) => contrastRatio(color, g)));

/**
 * The closest color to `color` that clears `min` against every ground: it is
 * walked toward black or white, whichever can reach the higher contrast.
 */
function ensureContrast(color: string, grounds: string[], min: number): string {
  if (minContrast(color, grounds) >= min) return color;

  const target = minContrast(BLACK, grounds) >= minContrast(WHITE, grounds) ? BLACK : WHITE;
  for (let step = 1; step <= 50; step++) {
    const candidate = mix(color, target, step / 50);
    if (minContrast(candidate, grounds) >= min) return candidate;
  }
  return target;
}

// ─── Derivation ──────────────────────────────────────────

export function deriveTheme({ primaryColor, accentColor, backgroundColor }: BrandColors): ThemeTokens {
  const primary = primaryColor;
  const accent = accentColor;
  const background = backgroundColor;
  const isLight = luminance(background) > 0.18;

  const card = isLight ? WHITE : mix(background, WHITE, 0.06);
  const secondary = mix(background, accent, 0.12);

  const foreground = ensureContrast(primary, [background, card, secondary], 4.5);
  const mutedForeground = ensureContrast(mix(foreground, background, 0.4), [background, card, secondary], 4.5);
  const primaryForeground = ensureContrast(background, [primary], 4.5);

  const goldHover = mix(accent, isLight ? BLACK : WHITE, 0.07);
  const accentForeground = ensureContrast(foreground, [accent, goldHover], 4.5);

  const sidebarAccent = mix(primary, primaryForeground, 0.1);
  const sidebarForeground = ensureContrast(primaryForeground, [primary, sidebarAccent], 4.5);

  const destructive = ensureContrast(DESTRUCTIVE, [background, card], 4.5);
  const success = ensureContrast(SUCCESS, [background, card], 4.5);

  return {
    "--background": background,
    "--foreground": foreground,
    "--card": card,
    "--card-foreground": foreground,
    "--popover": card,
    "--popover-foreground": foreground,
    "--primary": primary,
    "--primary-foreground": primaryForeground,
    "--secondary": secondary,
    "--secondary-foreground": foreground,
    "--muted": secondary,
    "--muted-foreground": mutedForeground,
    "--accent": accent,
    "--accent-foreground": accentForeground,
    "--destructive": destructive,
    "--success": success,
    "--success-foreground": ensureContrast(WHITE, [success], 4.5),
    "--gold": accent,
    "--gold-hover": goldHover,
    "--gold-text": ensureContrast(accent, [background, card], 4.5),
    "--gold-soft": mix(background, accent, 0.15),
    "--border": mix(background, foreground, 0.12),
    "--input": ensureContrast(mix(background, foreground, 0.5), [card, background], 3),
    "--ring": ensureContrast(accent, [card, background], 3),
    "--chart-1": accent,
    "--chart-2": primary,
    "--chart-3": success,
    "--chart-4": destructive,
    "--chart-5": mutedForeground,
    "--sidebar": primary,
    "--sidebar-foreground": sidebarForeground,
    "--sidebar-primary": accent,
    "--sidebar-primary-foreground": accentForeground,
    "--sidebar-accent": sidebarAccent,
    "--sidebar-accent-foreground": sidebarForeground,
    "--sidebar-border": sidebarAccent,
    "--sidebar-ring": accent,
  };
}

/**
 * The CSS variables to set on `<html>`. Empty for the default colors: the
 * hand-tuned palette in `globals.css` stays the source of truth for Made.
 */
export function themeOverrides(colors: BrandColors): ThemeTokens {
  const isDefault =
    colors.primaryColor === DEFAULT_BRAND.primaryColor &&
    colors.accentColor === DEFAULT_BRAND.accentColor &&
    colors.backgroundColor === DEFAULT_BRAND.backgroundColor;

  return isDefault ? {} : deriveTheme(colors);
}

/**
 * Pairs the derivation cannot fix because both sides are the admin's own
 * choices: the accent drawn on the primary (navbar tagline, sidebar highlight)
 * and primary buttons sitting on the page.
 */
export function themeWarnings({ primaryColor, accentColor, backgroundColor }: BrandColors): string[] {
  const warnings: string[] = [];

  if (contrastRatio(accentColor, primaryColor) < 3) {
    warnings.push(
      "El color de acento no se distingue sobre el color principal (barra superior y menú lateral)."
    );
  }
  if (contrastRatio(primaryColor, backgroundColor) < 3) {
    warnings.push(
      "El color principal casi no se distingue del fondo: los botones van a costar de ver."
    );
  }

  return warnings;
}

// ─── Settings → brand ────────────────────────────────────

type BrandSource = Pick<
  SiteSettings,
  "logoUrl" | "faviconUrl" | "primaryColor" | "accentColor" | "backgroundColor"
> & { fontKey: string | null; siteName?: string | null; tagline?: string | null; whatsappNumber?: string | null };

const validName = (value: string | null) => {
  const name = value?.trim() ?? "";
  return name && name.length <= SITE_NAME_MAX_LENGTH && SITE_NAME_PATTERN.test(name)
    ? name
    : DEFAULT_BRAND.siteName;
};

const validTagline = (value: string | null) => {
  const text = value?.trim() ?? "";
  return text && text.length <= TAGLINE_MAX_LENGTH && SITE_NAME_PATTERN.test(text)
    ? text
    : DEFAULT_BRAND.tagline;
};

const validWhatsappNumber = (value: string | null) =>
  value && /^\d+$/.test(value) && value.length >= WHATSAPP_MIN_DIGITS && value.length <= WHATSAPP_MAX_DIGITS
    ? value
    : DEFAULT_BRAND.whatsappNumber;

const validColor = (value: string | null, fallback: string) =>
  value && HEX_COLOR.test(value) ? value : fallback;

const validImage = (value: string | null, fallback: string) =>
  value && STORED_IMAGE_URL_PATTERN.test(value) ? value : fallback;

/**
 * Stored settings with defaults applied. Values are re-checked here rather than
 * trusted because they are about to be written into every page: a row edited
 * by hand must not get anything past what the API itself would accept.
 */
export function resolveBrand(settings: BrandSource | null): Brand {
  const fontKey = (FONT_KEYS as readonly string[]).includes(settings?.fontKey ?? "")
    ? (settings!.fontKey as FontKey)
    : DEFAULT_BRAND.fontKey;

  return {
    siteName: validName(settings?.siteName ?? null),
    tagline: validTagline(settings?.tagline ?? null),
    whatsappNumber: validWhatsappNumber(settings?.whatsappNumber ?? null),
    logoUrl: validImage(settings?.logoUrl ?? null, DEFAULT_BRAND.logoUrl),
    faviconUrl: validImage(settings?.faviconUrl ?? null, DEFAULT_BRAND.faviconUrl),
    primaryColor: validColor(settings?.primaryColor ?? null, DEFAULT_BRAND.primaryColor),
    accentColor: validColor(settings?.accentColor ?? null, DEFAULT_BRAND.accentColor),
    backgroundColor: validColor(settings?.backgroundColor ?? null, DEFAULT_BRAND.backgroundColor),
    fontKey,
  };
}
