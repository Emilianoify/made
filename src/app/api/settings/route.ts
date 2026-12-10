import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { updateSiteSettingsSchema } from "@/schemas/site-settings";
import { findSiteSettings, upsertSiteSettings } from "@/lib/db/site-settings";
import { deleteImage } from "@/lib/storage";
import { requireAdmin } from "@/lib/api-guard";
import { toISOString } from "@/lib/serialize";
import { SITE_SETTINGS_TAG } from "@/constants/site-settings";
import { ERROR_MESSAGES } from "@/constants/error";
import type { FontKey } from "@/constants/fonts";
import type { ApiResponse, SiteSettings } from "@/types";

type StoredSettings = Awaited<ReturnType<typeof findSiteSettings>>;

function serializeSettings(s: StoredSettings): SiteSettings {
  return {
    logoUrl: s?.logoUrl ?? null,
    logoPublicId: s?.logoPublicId ?? null,
    faviconUrl: s?.faviconUrl ?? null,
    faviconPublicId: s?.faviconPublicId ?? null,
    primaryColor: s?.primaryColor ?? null,
    accentColor: s?.accentColor ?? null,
    backgroundColor: s?.backgroundColor ?? null,
    fontKey: (s?.fontKey as FontKey | null | undefined) ?? null,
    siteName: s?.siteName ?? null,
    tagline: s?.tagline ?? null,
    whatsappNumber: s?.whatsappNumber ?? null,
    updatedAt: s ? toISOString(s.updatedAt) : null,
  };
}

// ─── GET /api/settings ───────────────────────────────────

export async function GET() {
  const settings = await findSiteSettings();

  return NextResponse.json<ApiResponse<SiteSettings>>({
    success: true,
    data: serializeSettings(settings),
  });
}

// ─── PATCH /api/settings ─────────────────────────────────

export async function PATCH(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = await request.json();
  const parsed = updateSiteSettingsSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await findSiteSettings();

  // An image the settings no longer point at is unreachable, so its file goes
  // too — but only when the field was sent and actually changed.
  const superseded: string[] = [];
  for (const field of ["logoPublicId", "faviconPublicId"] as const) {
    if (!(field in parsed.data)) continue;
    const previous = existing?.[field];
    if (previous && previous !== parsed.data[field]) superseded.push(previous);
  }

  const updated = await upsertSiteSettings(parsed.data);

  for (const key of superseded) {
    await deleteImage(key);
  }

  // Immediate expiry: the admin expects the next page load to show the change.
  revalidateTag(SITE_SETTINGS_TAG, { expire: 0 });

  return NextResponse.json<ApiResponse<SiteSettings>>({
    success: true,
    data: serializeSettings(updated),
  });
}
