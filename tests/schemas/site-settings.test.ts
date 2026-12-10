import { describe, expect, it } from "vitest";
import { updateSiteSettingsSchema } from "@/schemas/site-settings";

const KEY = "0b6c8e0e-1f2a-4b3c-8d4e-5f6a7b8c9d0e.webp";
const URL = `/uploads/${KEY}`;

describe("updateSiteSettingsSchema", () => {
  it("accepts hex colors and normalizes them to lowercase", () => {
    const parsed = updateSiteSettingsSchema.parse({
      primaryColor: "#2B2118",
      accentColor: "#c9943c",
      backgroundColor: "#FAF5EC",
    });

    expect(parsed).toEqual({
      primaryColor: "#2b2118",
      accentColor: "#c9943c",
      backgroundColor: "#faf5ec",
    });
  });

  it.each([
    "red",
    "#fff",
    "#2b2118ff",
    "2b2118",
    "#2b211g",
    "#2b2118;} body{display:none",
    "var(--x)",
  ])("rejects the color %j", (value) => {
    expect(updateSiteSettingsSchema.safeParse({ primaryColor: value }).success).toBe(false);
  });

  it("accepts a font from the curated list and rejects anything else", () => {
    expect(updateSiteSettingsSchema.safeParse({ fontKey: "lora" }).success).toBe(true);
    expect(updateSiteSettingsSchema.safeParse({ fontKey: "Comic Sans MS" }).success).toBe(false);
  });

  it("accepts null for every field, which means 'back to the default'", () => {
    const all = {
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
    };
    expect(updateSiteSettingsSchema.parse(all)).toEqual(all);
  });

  it("trims the site name and rejects blank, multi-line or overlong names", () => {
    expect(updateSiteSettingsSchema.parse({ siteName: "  Maade " })).toEqual({ siteName: "Maade" });
    expect(updateSiteSettingsSchema.safeParse({ siteName: "" }).success).toBe(false);
    expect(updateSiteSettingsSchema.safeParse({ siteName: "   " }).success).toBe(false);
    expect(updateSiteSettingsSchema.safeParse({ siteName: "Ma\nade" }).success).toBe(false);
    expect(updateSiteSettingsSchema.safeParse({ siteName: "x".repeat(41) }).success).toBe(false);
    expect(updateSiteSettingsSchema.safeParse({ siteName: "x".repeat(40) }).success).toBe(true);
  });

  it("trims the tagline and rejects blank, multi-line or overlong ones", () => {
    expect(updateSiteSettingsSchema.parse({ tagline: "  Café " })).toEqual({ tagline: "Café" });
    expect(updateSiteSettingsSchema.safeParse({ tagline: "  " }).success).toBe(false);
    expect(updateSiteSettingsSchema.safeParse({ tagline: "a\nb" }).success).toBe(false);
    expect(updateSiteSettingsSchema.safeParse({ tagline: "x".repeat(31) }).success).toBe(false);
    expect(updateSiteSettingsSchema.safeParse({ tagline: "x".repeat(30) }).success).toBe(true);
  });

  it("keeps only the digits of the WhatsApp number and rejects anything else", () => {
    expect(updateSiteSettingsSchema.parse({ whatsappNumber: " +54 9 11 3668-3319 " })).toEqual({
      whatsappNumber: "5491136683319",
    });
    expect(updateSiteSettingsSchema.safeParse({ whatsappNumber: "abc12345678" }).success).toBe(false);
    expect(updateSiteSettingsSchema.safeParse({ whatsappNumber: "1234567" }).success).toBe(false);
    expect(updateSiteSettingsSchema.safeParse({ whatsappNumber: "1".repeat(16) }).success).toBe(false);
    expect(updateSiteSettingsSchema.safeParse({ whatsappNumber: "1".repeat(15) }).success).toBe(true);
  });

  it("accepts a stored image whose URL and key belong together", () => {
    expect(
      updateSiteSettingsSchema.safeParse({ logoUrl: URL, logoPublicId: KEY }).success
    ).toBe(true);
    expect(
      updateSiteSettingsSchema.safeParse({ faviconUrl: URL, faviconPublicId: KEY }).success
    ).toBe(true);
  });

  it.each([
    ["an external URL", { logoUrl: "https://evil.example/logo.png", logoPublicId: KEY }],
    ["a URL without its key", { logoUrl: URL }],
    ["a key without its URL", { faviconPublicId: KEY }],
    [
      "a URL and key that do not match",
      { logoUrl: URL, logoPublicId: "11111111-1111-4111-8111-111111111111.webp" },
    ],
    ["a path traversal key", { faviconUrl: URL, faviconPublicId: "../secret.webp" }],
  ])("rejects %s", (_label, body) => {
    expect(updateSiteSettingsSchema.safeParse(body).success).toBe(false);
  });
});

describe("updateSiteSettingsSchema — logo and favicon are separate files", () => {
  it("rejects the same stored image as both logo and favicon", () => {
    // Replacing one later deletes its file, which would break the other.
    expect(
      updateSiteSettingsSchema.safeParse({
        logoUrl: URL,
        logoPublicId: KEY,
        faviconUrl: URL,
        faviconPublicId: KEY,
      }).success
    ).toBe(false);
  });
});
