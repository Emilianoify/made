"use client";

import { createContext, useContext } from "react";
import { DEFAULT_BRAND } from "@/constants/site-settings";

interface BrandContextValue {
  logoUrl: string;
  siteName: string;
}

const BrandContext = createContext<BrandContextValue>({
  logoUrl: DEFAULT_BRAND.logoUrl,
  siteName: DEFAULT_BRAND.siteName,
});

/** Hands the configured logo and name to client components (navbar, login, sidebar). */
export default function BrandProvider({
  logoUrl,
  siteName,
  children,
}: BrandContextValue & { children: React.ReactNode }) {
  return <BrandContext.Provider value={{ logoUrl, siteName }}>{children}</BrandContext.Provider>;
}

export function useBrandLogo(): string {
  return useContext(BrandContext).logoUrl;
}

export function useBrandName(): string {
  return useContext(BrandContext).siteName;
}
