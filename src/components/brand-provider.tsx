"use client";

import { createContext, useContext } from "react";
import { DEFAULT_BRAND } from "@/constants/site-settings";

interface BrandContextValue {
  logoUrl: string;
  siteName: string;
  tagline: string;
  whatsappNumber: string;
}

const BrandContext = createContext<BrandContextValue>({
  logoUrl: DEFAULT_BRAND.logoUrl,
  siteName: DEFAULT_BRAND.siteName,
  tagline: DEFAULT_BRAND.tagline,
  whatsappNumber: DEFAULT_BRAND.whatsappNumber,
});

/** Hands the configured logo and name to client components (navbar, login, sidebar). */
export default function BrandProvider({
  logoUrl,
  siteName,
  tagline,
  whatsappNumber,
  children,
}: BrandContextValue & { children: React.ReactNode }) {
  return <BrandContext.Provider value={{ logoUrl, siteName, tagline, whatsappNumber }}>{children}</BrandContext.Provider>;
}

export function useBrandLogo(): string {
  return useContext(BrandContext).logoUrl;
}

export function useBrandName(): string {
  return useContext(BrandContext).siteName;
}

export function useBrandTagline(): string {
  return useContext(BrandContext).tagline;
}

export function useBrandWhatsappNumber(): string {
  return useContext(BrandContext).whatsappNumber;
}
