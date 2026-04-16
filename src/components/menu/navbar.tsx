"use client";

import { ShoppingCart } from "lucide-react";
import Image from "next/image";
import { RESTAURANT } from "@/constants/restaurant";

interface NavbarProps {
  totalItems: number;
  onCartOpen: () => void;
}

export default function Navbar({ totalItems, onCartOpen }: NavbarProps) {
  return (
    <nav className="w-full bg-primary border-b-4 border-gold">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Image
            src={RESTAURANT.logo}
            loading="eager"
            alt={`${RESTAURANT.name} Logo`}
            width={64}
            height={64}
            className="rounded-full object-contain"
          />
          <span className="text-primary-foreground text-2xl font-bold tracking-wide">
            {RESTAURANT.name}
          </span>
        </div>
        <button
          onClick={onCartOpen}
          className="relative text-gold hover:text-primary-foreground transition-colors cursor-pointer p-2"
          aria-label="Abrir carrito"
        >
          <ShoppingCart size={28} />
          {totalItems > 0 && (
            <span className="absolute top-0 right-0 bg-destructive text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
              {totalItems}
            </span>
          )}
        </button>
      </div>
    </nav>
  );
}
