import { cache } from "react";
import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import { findSiteSettings } from "@/lib/db/site-settings";
import { resolveBrand } from "@/lib/theme";
import { SITE_SETTINGS_TAG } from "@/constants/site-settings";
import type { Brand } from "@/types/site-settings";

/** One database read until `PATCH /api/settings` expires the tag. */
const loadSettings = unstable_cache(() => findSiteSettings(), ["site-settings"], {
  tags: [SITE_SETTINGS_TAG],
});

/**
 * The brand the current request renders with.
 *
 * `connection()` keeps pages that read it out of build-time prerendering: the
 * Docker build runs with a placeholder DATABASE_URL, and a prerendered page
 * would freeze whatever brand existed at build time anyway. A failed read falls
 * back to the default brand — a database hiccup must not take the menu down
 * over a color.
 */
export const getBrand = cache(async (): Promise<Brand> => {
  await connection();
  try {
    return resolveBrand(await loadSettings());
  } catch (error) {
    console.error("[brand] could not read site settings, using the defaults", error);
    return resolveBrand(null);
  }
});
