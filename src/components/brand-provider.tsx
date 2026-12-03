"use client";

import { createContext, useContext } from "react";
import { DEFAULT_BRAND } from "@/constants/site-settings";

const LogoContext = createContext<string>(DEFAULT_BRAND.logoUrl);

/** Hands the configured logo to client components (navbar, login). */
export default function BrandProvider({
  logoUrl,
  children,
}: {
  logoUrl: string;
  children: React.ReactNode;
}) {
  return <LogoContext.Provider value={logoUrl}>{children}</LogoContext.Provider>;
}

export function useBrandLogo(): string {
  return useContext(LogoContext);
}
