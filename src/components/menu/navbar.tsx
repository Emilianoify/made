"use client";

import { ShoppingCart } from "lucide-react";
import Image from "next/image";
import { useBrandLogo, useBrandName, useBrandTagline } from "@/components/brand-provider";

interface NavbarProps {
  totalItems: number;
  onCartOpen: () => void;
}

export default function Navbar({ totalItems, onCartOpen }: NavbarProps) {
  const logoUrl = useBrandLogo();
  const siteName = useBrandName();
  const tagline = useBrandTagline();
  return (
    <nav className="w-full border-b-4 border-gold bg-primary">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <Image
            src={logoUrl}
            loading="eager"
            alt=""
            width={64}
            height={64}
            className="size-14 rounded-full object-contain sm:size-16"
          />
          <div className="flex flex-col">
            <span className="text-2xl leading-none font-bold tracking-wide text-primary-foreground">
              {siteName}
            </span>
            {/* The tagline is on the mark itself; saying it out loud costs a line and buys the whole tone. */}
            <span className="mt-1 text-[0.6875rem] tracking-[0.18em] text-gold uppercase">
              {tagline}
            </span>
          </div>
        </div>
        <button
          onClick={onCartOpen}
          className="relative cursor-pointer p-2 text-gold transition-colors hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-gold/50"
          aria-label={
            totalItems > 0
              ? `Abrir carrito, ${totalItems} ${totalItems === 1 ? "producto" : "productos"}`
              : "Abrir carrito"
          }
        >
          <ShoppingCart size={28} />
          {totalItems > 0 && (
            <span className="absolute top-0 right-0 flex size-5 items-center justify-center rounded-full bg-gold text-xs font-bold tabular-nums text-accent-foreground">
              {totalItems}
            </span>
          )}
        </button>
      </div>
    </nav>
  );
}
