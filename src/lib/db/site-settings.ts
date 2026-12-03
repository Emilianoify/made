import { prisma } from "@/lib/prisma";
import { SITE_SETTINGS_ID } from "@/constants/site-settings";
import type { UpdateSiteSettingsInput } from "@/schemas/site-settings";

export function findSiteSettings() {
  return prisma.siteSettings.findUnique({ where: { id: SITE_SETTINGS_ID } });
}

/** The row is created on first save; until then every setting is the default. */
export function upsertSiteSettings(data: UpdateSiteSettingsInput) {
  return prisma.siteSettings.upsert({
    where: { id: SITE_SETTINGS_ID },
    create: { id: SITE_SETTINGS_ID, ...data },
    update: data,
  });
}
