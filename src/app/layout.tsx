import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { Toaster } from "@/components/ui/sonner";
import BrandProvider from "@/components/brand-provider";
import { getBrand } from "@/lib/brand";
import { FONTS, geistMono } from "@/lib/fonts";
import { themeOverrides } from "@/lib/theme";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrand();

  return {
    title: `${brand.siteName} — Menú Digital`,
    description: `Menú digital de ${brand.siteName}`,
    icons: {
      icon: brand.faviconUrl,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const brand = await getBrand();

  return (
    <html
      lang="es-AR"
      className={`${FONTS[brand.fontKey].variable} ${geistMono.variable} h-full antialiased`}
      // Custom properties on <html> outrank the `:root` palette in globals.css.
      // Every value is a validated #rrggbb, derived by src/lib/theme.ts.
      style={themeOverrides(brand) as CSSProperties}
    >
      <body className="min-h-full flex flex-col " suppressHydrationWarning>
        <BrandProvider logoUrl={brand.logoUrl} siteName={brand.siteName} tagline={brand.tagline} whatsappNumber={brand.whatsappNumber}>{children}</BrandProvider>
        <Toaster position="bottom-center" />
      </body>
    </html>
  );
}
