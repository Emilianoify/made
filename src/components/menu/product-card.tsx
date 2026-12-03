"use client";

import Image from "next/image";
import { Plus } from "lucide-react";
import type { Product } from "@/types/product";
import { formatPrice } from "@/lib/format";

interface ProductCardProps {
  product: Product;
  onAddToCart: (product: Product) => void;
}

export default function ProductCard({
  product,
  onAddToCart,
}: ProductCardProps) {
  const hasDiscount = product.discount !== null && product.discount > 0;
  const finalPrice = hasDiscount
    ? product.price - (product.price * product.discount!) / 100
    : product.price;

  return (
    <div className="group flex flex-row gap-3 overflow-hidden rounded-xl border border-border bg-card p-3 transition-shadow hover:shadow-md sm:gap-4 sm:p-4">
      <div className="flex flex-1 flex-col justify-between">
        <div>
          <h3 className="text-base leading-tight font-semibold text-foreground">
            {product.name}
          </h3>
          {product.description && (
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground sm:text-sm">
              {product.description}
            </p>
          )}
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div className="flex flex-col">
            <span className="text-base font-bold tabular-nums text-foreground">
              {formatPrice(finalPrice)}
            </span>
            {hasDiscount && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs tabular-nums text-muted-foreground line-through">
                  {formatPrice(product.price)}
                </span>
                <span className="rounded-full bg-success/12 px-1.5 py-0.5 text-xs font-bold text-success">
                  -{product.discount}%
                </span>
              </div>
            )}
          </div>

          {/*
            Gold fill with espresso text, never white: white on this gold is
            2.70:1 and fails contrast outright. See the note in globals.css.
          */}
          <button
            onClick={() => {
              onAddToCart(product);
            }}
            aria-label={`Agregar ${product.name} al pedido`}
            className="ml-auto flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg bg-gold px-4 text-sm font-bold text-accent-foreground transition-colors hover:bg-gold-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <Plus size={16} strokeWidth={3} />
            Agregar
          </button>
        </div>
      </div>

      {product.imageUrl && (
        <div className="relative flex shrink-0 items-center">
          <Image
            loading="eager"
            src={product.imageUrl}
            alt={product.name}
            width={112}
            height={112}
            className="h-24 w-24 rounded-lg object-cover sm:h-28 sm:w-28"
          />
          {hasDiscount && (
            <span className="absolute top-1 left-1 rounded-md bg-success px-1.5 py-0.5 text-[0.625rem] font-bold text-success-foreground">
              -{product.discount}%
            </span>
          )}
        </div>
      )}
    </div>
  );
}
