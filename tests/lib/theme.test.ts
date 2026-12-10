import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  deriveTheme,
  resolveBrand,
  themeOverrides,
  themeWarnings,
} from "@/lib/theme";
import { DEFAULT_BRAND } from "@/constants/site-settings";

const PALETTES = {
  made: { primaryColor: "#2b2118", accentColor: "#c9943c", backgroundColor: "#faf5ec" },
  navy: { primaryColor: "#1e3a5f", accentColor: "#e07a5f", backgroundColor: "#ffffff" },
  // Hostile inputs: a light "primary", a near-black page, a neon accent.
  lightPrimary: { primaryColor: "#f0f0f0", accentColor: "#ffff00", backgroundColor: "#ffffff" },
  darkPage: { primaryColor: "#7c3aed", accentColor: "#22c55e", backgroundColor: "#111111" },
  midGray: { primaryColor: "#808080", accentColor: "#808080", backgroundColor: "#808080" },
};

/** Text pairs that must clear 4.5:1, and UI boundaries that must clear 3:1. */
const TEXT_PAIRS: Array<[string, string]> = [
  ["--foreground", "--background"],
  ["--card-foreground", "--card"],
  ["--popover-foreground", "--popover"],
  ["--primary-foreground", "--primary"],
  ["--secondary-foreground", "--secondary"],
  ["--muted-foreground", "--background"],
  ["--muted-foreground", "--muted"],
  ["--accent-foreground", "--accent"],
  ["--gold-text", "--background"],
  ["--gold-text", "--card"],
  ["--sidebar-foreground", "--sidebar"],
  ["--sidebar-primary-foreground", "--sidebar-primary"],
  ["--sidebar-accent-foreground", "--sidebar-accent"],
  ["--destructive", "--background"],
  ["--success", "--background"],
  ["--success-foreground", "--success"],
];
const UI_PAIRS: Array<[string, string]> = [
  ["--input", "--card"],
  ["--ring", "--card"],
];

describe("contrastRatio", () => {
  it("is 21 for black on white and 1 for a color on itself", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#c9943c", "#c9943c")).toBeCloseTo(1, 5);
  });

  it("matches the ratio documented for the current palette", () => {
    // globals.css: "Text ON gold is always --foreground (5.84:1)".
    expect(contrastRatio("#2b2118", "#c9943c")).toBeCloseTo(5.84, 1);
  });
});

describe("deriveTheme", () => {
  it.each(Object.entries(PALETTES))("%s: every token is a #rrggbb value", (_name, colors) => {
    const theme = deriveTheme(colors);
    for (const [name, value] of Object.entries(theme)) {
      expect(name).toMatch(/^--[a-z0-9-]+$/);
      expect(value).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it.each(Object.entries(PALETTES))("%s: every text pair clears 4.5:1", (_name, colors) => {
    const theme = deriveTheme(colors);
    for (const [fg, bg] of TEXT_PAIRS) {
      expect(contrastRatio(theme[fg], theme[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(Object.entries(PALETTES))("%s: field and focus boundaries clear 3:1", (_name, colors) => {
    const theme = deriveTheme(colors);
    for (const [fg, bg] of UI_PAIRS) {
      expect(contrastRatio(theme[fg], theme[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps the three chosen colors as the brand fills", () => {
    const theme = deriveTheme(PALETTES.navy);
    expect(theme["--primary"]).toBe("#1e3a5f");
    expect(theme["--accent"]).toBe("#e07a5f");
    expect(theme["--gold"]).toBe("#e07a5f");
    expect(theme["--background"]).toBe("#ffffff");
    expect(theme["--sidebar"]).toBe("#1e3a5f");
  });

  it("covers every color token globals.css defines", () => {
    expect(Object.keys(deriveTheme(PALETTES.made)).sort()).toEqual(
      [
        "--background", "--foreground", "--card", "--card-foreground", "--popover",
        "--popover-foreground", "--primary", "--primary-foreground", "--secondary",
        "--secondary-foreground", "--muted", "--muted-foreground", "--accent",
        "--accent-foreground", "--destructive", "--success", "--success-foreground",
        "--gold", "--gold-hover", "--gold-text", "--gold-soft", "--border", "--input",
        "--ring", "--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5",
        "--sidebar", "--sidebar-foreground", "--sidebar-primary",
        "--sidebar-primary-foreground", "--sidebar-accent", "--sidebar-accent-foreground",
        "--sidebar-border", "--sidebar-ring",
      ].sort()
    );
  });
});

describe("themeOverrides", () => {
  it("is empty for the default colors, so globals.css applies untouched", () => {
    expect(themeOverrides(PALETTES.made)).toEqual({});
  });

  it("is the derived theme once any color differs", () => {
    expect(themeOverrides(PALETTES.navy)).toEqual(deriveTheme(PALETTES.navy));
  });
});

describe("themeWarnings", () => {
  it("has nothing to say about the default palette", () => {
    expect(themeWarnings(PALETTES.made)).toEqual([]);
  });

  it("warns when the accent does not read on the primary color", () => {
    expect(themeWarnings(PALETTES.midGray)).toContain(
      "El color de acento no se distingue sobre el color principal (barra superior y menú lateral)."
    );
  });

  it("warns when the primary color is too close to the background", () => {
    expect(themeWarnings(PALETTES.lightPrimary)).toContain(
      "El color principal casi no se distingue del fondo: los botones van a costar de ver."
    );
  });
});

describe("resolveBrand", () => {
  it("is the default brand when nothing was saved", () => {
    expect(resolveBrand(null)).toEqual(DEFAULT_BRAND);
  });

  it("applies saved values and keeps defaults for the rest", () => {
    expect(
      resolveBrand({
        logoUrl: "/uploads/0b6c8e0e-1f2a-4b3c-8d4e-5f6a7b8c9d0e.webp",
        faviconUrl: null,
        primaryColor: "#1e3a5f",
        accentColor: null,
        backgroundColor: null,
        fontKey: "lora",
        siteName: "Maade",
        tagline: "Café de autor",
        whatsappNumber: "5491100001111",
      })
    ).toEqual({ ...DEFAULT_BRAND, siteName: "Maade", tagline: "Café de autor", whatsappNumber: "5491100001111", logoUrl: "/uploads/0b6c8e0e-1f2a-4b3c-8d4e-5f6a7b8c9d0e.webp", primaryColor: "#1e3a5f", fontKey: "lora" });
  });

  it("ignores a stored value that is no longer valid", () => {
    expect(
      resolveBrand({
        logoUrl: "https://evil.example/logo.png",
        faviconUrl: "javascript:alert(1)",
        primaryColor: "not-a-color",
        accentColor: null,
        backgroundColor: null,
        fontKey: "removed-font",
        siteName: "  ",
        tagline: "x".repeat(31),
        whatsappNumber: "12ab",
      })
    ).toEqual(DEFAULT_BRAND);
  });
});
