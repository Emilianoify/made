import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findSiteSettings: vi.fn(),
  upsertSiteSettings: vi.fn(),
  deleteImage: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/api-guard", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/db/site-settings", () => ({
  findSiteSettings: mocks.findSiteSettings,
  upsertSiteSettings: mocks.upsertSiteSettings,
}));
vi.mock("@/lib/storage", () => ({ deleteImage: mocks.deleteImage }));
vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag }));

const { GET, PATCH } = await import("@/app/api/settings/route");

const OLD_KEY = "0b6c8e0e-1f2a-4b3c-8d4e-5f6a7b8c9d0e.webp";
const NEW_KEY = "11111111-1111-4111-8111-111111111111.webp";

const STORED = {
  id: "default",
  logoUrl: `/uploads/${OLD_KEY}`,
  logoPublicId: OLD_KEY,
  faviconUrl: null,
  faviconPublicId: null,
  primaryColor: "#2b2118",
  accentColor: null,
  backgroundColor: null,
  fontKey: null,
  siteName: "Maade",
  tagline: "Café de autor",
  whatsappNumber: "5491100001111",
  updatedAt: new Date("2026-12-01T00:00:00.000Z"),
};

const patch = (body: unknown) =>
  PATCH(
    new Request("http://localhost/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue({ ok: true, user: { id: "u1", role: "ADMIN" } });
  mocks.findSiteSettings.mockResolvedValue(STORED);
  mocks.upsertSiteSettings.mockImplementation(async (data) => ({ ...STORED, ...data }));
  mocks.deleteImage.mockResolvedValue({ result: "ok" });
});

describe("GET /api/settings", () => {
  it("returns the stored settings", async () => {
    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: {
        logoUrl: `/uploads/${OLD_KEY}`,
        logoPublicId: OLD_KEY,
        faviconUrl: null,
        faviconPublicId: null,
        primaryColor: "#2b2118",
        accentColor: null,
        backgroundColor: null,
        fontKey: null,
        siteName: "Maade",
        tagline: "Café de autor",
        whatsappNumber: "5491100001111",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    });
  });

  it("returns all-null settings when nothing was ever saved", async () => {
    mocks.findSiteSettings.mockResolvedValue(null);
    const body = await (await GET()).json();

    expect(body.data).toEqual({
      logoUrl: null,
      logoPublicId: null,
      faviconUrl: null,
      faviconPublicId: null,
      primaryColor: null,
      accentColor: null,
      backgroundColor: null,
      fontKey: null,
      siteName: null,
      tagline: null,
      whatsappNumber: null,
      updatedAt: null,
    });
  });
});

describe("PATCH /api/settings", () => {
  it("returns the guard's response and changes nothing when the caller is not admin", async () => {
    const forbidden = NextResponse.json({ success: false, error: "No tenés permiso para hacer esto" }, { status: 403 });
    mocks.requireAdmin.mockResolvedValue({ ok: false, response: forbidden });

    const res = await patch({ primaryColor: "#000000" });

    expect(res.status).toBe(403);
    expect(mocks.upsertSiteSettings).not.toHaveBeenCalled();
    expect(mocks.deleteImage).not.toHaveBeenCalled();
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });

  it("rejects invalid data with 400 and leaves the stored settings untouched", async () => {
    const res = await patch({ primaryColor: "red;}", fontKey: "papyrus" });
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error).toBe("Datos inválidos");
    expect(mocks.upsertSiteSettings).not.toHaveBeenCalled();
    expect(mocks.deleteImage).not.toHaveBeenCalled();
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });

  it("persists the parsed values and invalidates the cached settings", async () => {
    const res = await patch({ accentColor: "#AA3300", fontKey: "lora" });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(mocks.upsertSiteSettings).toHaveBeenCalledWith({
      accentColor: "#aa3300",
      fontKey: "lora",
    });
    expect(body.data.accentColor).toBe("#aa3300");
    expect(body.data.fontKey).toBe("lora");
    expect(mocks.revalidateTag).toHaveBeenCalledWith("site-settings", { expire: 0 });
    expect(mocks.deleteImage).not.toHaveBeenCalled();
  });

  it("persists a trimmed site name and rejects a blank one", async () => {
    const res = await patch({ siteName: "  Maade  " });
    expect(res.status).toBe(200);
    expect(mocks.upsertSiteSettings).toHaveBeenCalledWith({ siteName: "Maade" });
    expect((await res.json()).data.siteName).toBe("Maade");

    mocks.upsertSiteSettings.mockClear();
    const blank = await patch({ siteName: "   " });
    expect(blank.status).toBe(400);
    expect(mocks.upsertSiteSettings).not.toHaveBeenCalled();
  });

  it("persists a trimmed tagline and rejects a blank one", async () => {
    const res = await patch({ tagline: "  Café de autor " });
    expect(res.status).toBe(200);
    expect(mocks.upsertSiteSettings).toHaveBeenCalledWith({ tagline: "Café de autor" });

    mocks.upsertSiteSettings.mockClear();
    const blank = await patch({ tagline: "  " });
    expect(blank.status).toBe(400);
    expect(mocks.upsertSiteSettings).not.toHaveBeenCalled();
  });

  it("persists the WhatsApp number as digits and rejects a malformed one", async () => {
    const res = await patch({ whatsappNumber: "+54 9 11 5555-0000" });
    expect(res.status).toBe(200);
    expect(mocks.upsertSiteSettings).toHaveBeenCalledWith({ whatsappNumber: "5491155550000" });

    mocks.upsertSiteSettings.mockClear();
    const bad = await patch({ whatsappNumber: "hola" });
    expect(bad.status).toBe(400);
    expect(mocks.upsertSiteSettings).not.toHaveBeenCalled();
  });

  it("deletes the previous logo file once a new one is saved", async () => {
    await patch({ logoUrl: `/uploads/${NEW_KEY}`, logoPublicId: NEW_KEY });

    expect(mocks.deleteImage).toHaveBeenCalledTimes(1);
    expect(mocks.deleteImage).toHaveBeenCalledWith(OLD_KEY);
  });

  it("deletes the logo file when the logo is reset to the default", async () => {
    await patch({ logoUrl: null, logoPublicId: null });

    expect(mocks.deleteImage).toHaveBeenCalledWith(OLD_KEY);
  });

  it("keeps the logo file when the request does not touch the logo", async () => {
    await patch({ primaryColor: "#101010" });

    expect(mocks.deleteImage).not.toHaveBeenCalled();
  });
});
