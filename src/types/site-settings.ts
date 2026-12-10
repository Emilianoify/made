import type { FontKey } from "@/constants/fonts";

/** Stored appearance settings. `null` means "use the default". */
export interface SiteSettings {
  logoUrl: string | null;
  logoPublicId: string | null;
  faviconUrl: string | null;
  faviconPublicId: string | null;
  primaryColor: string | null;
  accentColor: string | null;
  backgroundColor: string | null;
  fontKey: FontKey | null;
  siteName: string | null;
  tagline: string | null;
  whatsappNumber: string | null;
  updatedAt: string | null;
}

/** Settings with every default applied — what the page actually renders. */
export interface Brand {
  siteName: string;
  tagline: string;
  whatsappNumber: string;
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  fontKey: FontKey;
}
