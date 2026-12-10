"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { AlertTriangle, RotateCcw, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ImageUpload from "@/components/admin/ImageUpload";
import { useImageUpload } from "@/hooks/useImageUpload";
import api from "@/lib/axios";
import { getApiErrorMessage } from "@/lib/api-error";
import { FONTS } from "@/lib/fonts";
import { deriveTheme, themeWarnings, type BrandColors } from "@/lib/theme";
import { FONT_OPTIONS, type FontKey } from "@/constants/fonts";
import { DEFAULT_BRAND, SITE_NAME_MAX_LENGTH, TAGLINE_MAX_LENGTH } from "@/constants/site-settings";
import { ERROR_MESSAGES } from "@/constants/error";
import { SUCCESS_MESSAGES } from "@/constants/success";
import type { ApiResponse, SiteSettings } from "@/types";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const COLOR_FIELDS: Array<{ key: keyof BrandColors; label: string; hint: string }> = [
  { key: "primaryColor", label: "Principal", hint: "Barra superior, botones y menú lateral" },
  { key: "accentColor", label: "Acento", hint: "Detalles, precios y elementos destacados" },
  { key: "backgroundColor", label: "Fondo", hint: "Fondo de la página" },
];

const DEFAULT_COLORS: BrandColors = {
  primaryColor: DEFAULT_BRAND.primaryColor,
  accentColor: DEFAULT_BRAND.accentColor,
  backgroundColor: DEFAULT_BRAND.backgroundColor,
};

/** A value equal to the default is stored as null, so it follows the default. */
const orNull = (value: string, fallback: string) =>
  value.toLowerCase() === fallback ? null : value.toLowerCase();

export default function AppearanceSettings() {
  const router = useRouter();
  const logo = useImageUpload();
  const favicon = useImageUpload();
  const { resetImage: resetLogo } = logo;
  const { resetImage: resetFavicon } = favicon;

  const [colors, setColors] = useState<BrandColors>(DEFAULT_COLORS);
  const [siteName, setSiteName] = useState<string>(DEFAULT_BRAND.siteName);
  const [tagline, setTagline] = useState<string>(DEFAULT_BRAND.tagline);
  const [whatsapp, setWhatsapp] = useState<string>(DEFAULT_BRAND.whatsappNumber);
  const [fontKey, setFontKey] = useState<FontKey>(DEFAULT_BRAND.fontKey);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    api
      .get<ApiResponse<SiteSettings>>("/settings")
      .then((res) => {
        if (!active || !res.data.success) return;
        const s = res.data.data;
        setColors({
          primaryColor: s.primaryColor ?? DEFAULT_COLORS.primaryColor,
          accentColor: s.accentColor ?? DEFAULT_COLORS.accentColor,
          backgroundColor: s.backgroundColor ?? DEFAULT_COLORS.backgroundColor,
        });
        setSiteName(s.siteName ?? DEFAULT_BRAND.siteName);
        setTagline(s.tagline ?? DEFAULT_BRAND.tagline);
        setWhatsapp(s.whatsappNumber ?? DEFAULT_BRAND.whatsappNumber);
        setFontKey(s.fontKey ?? DEFAULT_BRAND.fontKey);
        resetLogo(s.logoUrl, s.logoPublicId);
        resetFavicon(s.faviconUrl, s.faviconPublicId);
      })
      .catch((err) => active && setError(getApiErrorMessage(err)))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [resetLogo, resetFavicon]);

  const colorsValid = COLOR_FIELDS.every(({ key }) => HEX_COLOR.test(colors[key]));
  const trimmedName = siteName.trim();
  const trimmedTagline = tagline.trim();
  const trimmedWhatsapp = whatsapp.trim();

  const previewColors = useMemo<BrandColors>(
    () =>
      colorsValid
        ? {
            primaryColor: colors.primaryColor.toLowerCase(),
            accentColor: colors.accentColor.toLowerCase(),
            backgroundColor: colors.backgroundColor.toLowerCase(),
          }
        : DEFAULT_COLORS,
    [colors, colorsValid]
  );
  const previewTheme = useMemo(() => deriveTheme(previewColors), [previewColors]);
  const warnings = useMemo(() => themeWarnings(previewColors), [previewColors]);

  function setColor(key: keyof BrandColors, value: string) {
    setColors((prev) => ({ ...prev, [key]: value }));
  }

  async function save(payload: Record<string, string | null>, message: string) {
    setSaving(true);
    setError(null);
    try {
      const res = await api.patch<ApiResponse<SiteSettings>>("/settings", payload);
      if (!res.data.success) {
        setError(res.data.error);
        return false;
      }
      await Promise.all([logo.commit(), favicon.commit()]);
      toast.success(message);
      // Re-render the server layout so the dashboard itself picks up the change.
      router.refresh();
      return true;
    } catch (err) {
      setError(getApiErrorMessage(err));
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSave() {
    if (!trimmedName) {
      setError(ERROR_MESSAGES.SITE_NAME_REQUIRED);
      return;
    }
    if (!colorsValid) {
      setError(ERROR_MESSAGES.INVALID_COLOR);
      return;
    }

    await save(
      {
        primaryColor: orNull(colors.primaryColor, DEFAULT_COLORS.primaryColor),
        accentColor: orNull(colors.accentColor, DEFAULT_COLORS.accentColor),
        backgroundColor: orNull(colors.backgroundColor, DEFAULT_COLORS.backgroundColor),
        siteName: trimmedName === DEFAULT_BRAND.siteName ? null : trimmedName,
        tagline:
          !trimmedTagline || trimmedTagline === DEFAULT_BRAND.tagline ? null : trimmedTagline,
        whatsappNumber:
          !trimmedWhatsapp || trimmedWhatsapp === DEFAULT_BRAND.whatsappNumber ? null : trimmedWhatsapp,
        fontKey: fontKey === DEFAULT_BRAND.fontKey ? null : fontKey,
        logoUrl: logo.url,
        logoPublicId: logo.publicId,
        faviconUrl: favicon.url,
        faviconPublicId: favicon.publicId,
      },
      SUCCESS_MESSAGES.APPEARANCE_SAVED
    );
  }

  async function handleRestore() {
    if (!confirm("¿Volver al nombre, el slogan, el teléfono, el logo, los colores y la fuente originales?")) return;

    logo.clearImage();
    favicon.clearImage();
    const restored = await save(
      {
        primaryColor: null,
        accentColor: null,
        backgroundColor: null,
        siteName: null,
        tagline: null,
        whatsappNumber: null,
        fontKey: null,
        logoUrl: null,
        logoPublicId: null,
        faviconUrl: null,
        faviconPublicId: null,
      },
      SUCCESS_MESSAGES.APPEARANCE_RESTORED
    );
    if (restored) {
      setColors(DEFAULT_COLORS);
      setSiteName(DEFAULT_BRAND.siteName);
      setTagline(DEFAULT_BRAND.tagline);
      setWhatsapp(DEFAULT_BRAND.whatsappNumber);
      setFontKey(DEFAULT_BRAND.fontKey);
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Cargando apariencia…</p>;
  }

  const previewLogo = logo.preview ?? DEFAULT_BRAND.logoUrl;

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Apariencia</h2>
        <p className="text-sm text-muted-foreground">
          Nombre, logo, colores y fuente del menú y del panel. Los cambios se aplican al guardar.
        </p>
      </div>

      {error && (
        <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">{error}</p>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <Label htmlFor="site-name">Nombre</Label>
            <Input
              id="site-name"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              aria-invalid={!trimmedName}
              maxLength={SITE_NAME_MAX_LENGTH}
            />
            <span className="text-xs text-muted-foreground">
              Se muestra en la barra superior, el panel, la pestaña del navegador y el mensaje de WhatsApp.
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="site-tagline">Slogan</Label>
            <Input
              id="site-tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              maxLength={TAGLINE_MAX_LENGTH}
            />
            <span className="text-xs text-muted-foreground">
              Va debajo del nombre en la barra superior. Si lo dejás vacío, se usa el original.
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="site-whatsapp">Teléfono de WhatsApp</Label>
            <Input
              id="site-whatsapp"
              type="tel"
              inputMode="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="+54 9 11 1234-5678"
            />
            <span className="text-xs text-muted-foreground">
              A este número llegan los pedidos. Incluí el código de país. Si lo dejás vacío, se usa el original.
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <ImageUpload hook={logo} label="Logo" />
              {!logo.preview && (
                <span className="text-xs text-muted-foreground">Usando el logo original.</span>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <ImageUpload hook={favicon} label="Favicon" />
              <span className="text-xs text-muted-foreground">
                {favicon.preview
                  ? "Ícono de la pestaña del navegador."
                  : "Usando el ícono original. Ideal: imagen cuadrada."}
              </span>
            </div>
          </div>

          <fieldset className="flex flex-col gap-4">
            <legend className="text-sm font-medium text-foreground mb-2">Colores</legend>
            {COLOR_FIELDS.map(({ key, label, hint }) => {
              const valid = HEX_COLOR.test(colors[key]);
              return (
                <div key={key} className="flex items-center gap-3">
                  <input
                    type="color"
                    aria-label={`Elegir color ${label.toLowerCase()}`}
                    value={valid ? colors[key].toLowerCase() : "#000000"}
                    onChange={(e) => setColor(key, e.target.value)}
                    className="size-10 shrink-0 cursor-pointer rounded-lg border border-input bg-transparent p-0.5"
                  />
                  <div className="flex flex-1 flex-col gap-1">
                    <Label htmlFor={`color-${key}`}>{label}</Label>
                    <span className="text-xs text-muted-foreground">{hint}</span>
                  </div>
                  <Input
                    id={`color-${key}`}
                    value={colors[key]}
                    onChange={(e) => setColor(key, e.target.value.trim())}
                    aria-invalid={!valid}
                    maxLength={7}
                    className="w-28 font-mono"
                  />
                </div>
              );
            })}
          </fieldset>

          {warnings.length > 0 && (
            <ul className="flex flex-col gap-2 rounded-lg bg-gold-soft px-3 py-2 text-sm text-foreground">
              {warnings.map((w) => (
                <li key={w} className="flex gap-2">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-gold-text" />
                  {w}
                </li>
              ))}
            </ul>
          )}

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-foreground mb-2">Fuente</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup">
              {FONT_OPTIONS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={fontKey === key}
                  onClick={() => setFontKey(key)}
                  style={FONTS[key].style}
                  className={`rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
                    fontKey === key
                      ? "border-primary bg-secondary"
                      : "border-border hover:bg-muted"
                  }`}
                >
                  <span className="block text-base">{label}</span>
                  <span className="block text-xs text-muted-foreground">Aa Bb 123</span>
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-foreground">Vista previa</span>
          <div
            className="overflow-hidden rounded-xl border border-border bg-background text-foreground"
            style={{ ...(previewTheme as CSSProperties), ...FONTS[fontKey].style }}
          >
            <div className="flex items-center justify-between border-b-4 border-gold bg-primary px-4 py-3">
              <div className="flex items-center gap-3">
                <Image
                  src={previewLogo}
                  alt=""
                  width={48}
                  height={48}
                  className="size-12 rounded-full object-contain"
                />
                <div className="flex flex-col">
                  <span className="text-xl leading-none font-bold text-primary-foreground">
                    {trimmedName || DEFAULT_BRAND.siteName}
                  </span>
                  <span className="mt-1 text-[0.6875rem] tracking-[0.18em] text-gold uppercase">
                    {trimmedTagline || DEFAULT_BRAND.tagline}
                  </span>
                </div>
              </div>
              <ShoppingCart size={24} className="text-gold" />
            </div>
            <div className="flex flex-col gap-3 p-4">
              <div className="flex gap-2">
                <span className="rounded-full bg-primary px-3 py-1 text-sm text-primary-foreground">
                  Cafetería
                </span>
                <span className="rounded-full bg-secondary px-3 py-1 text-sm text-secondary-foreground">
                  Pastelería
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-lg border border-border bg-card p-3 text-card-foreground">
                <span className="font-semibold">Medialuna de manteca</span>
                <span className="text-sm text-muted-foreground">Recién horneada, todos los días.</span>
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-bold text-gold-text">$ 1.200</span>
                  <span className="rounded-lg bg-gold px-3 py-1 text-sm font-medium text-accent-foreground">
                    Agregar
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={handleSave} disabled={saving || logo.isUploading || favicon.isUploading}>
          {saving ? SUCCESS_MESSAGES.SAVING : "Guardar apariencia"}
        </Button>
        <Button variant="outline" onClick={handleRestore} disabled={saving}>
          <RotateCcw size={16} data-icon="inline-start" />
          Restaurar
        </Button>
      </div>
    </section>
  );
}
