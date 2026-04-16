"use client";

import Image from "next/image";
import type { Product } from "@/types/product";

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
    <div className="bg-card rounded-xl border border-border overflow-hidden flex flex-row p-3 sm:p-4 gap-3 sm:gap-4 hover:shadow-sm transition-shadow">
      <div className="flex flex-col flex-1 justify-between">
        <div>
          <h3 className="font-semibold text-foreground text-base leading-tight">
            {product.name}
          </h3>
          {product.description && (
            <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 mt-1">
              {product.description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-4 mt-2">
          <div className="flex flex-col">
            <span className="text-sm font-bold text-foreground">
              ${finalPrice.toFixed(2)}
            </span>
            {hasDiscount && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground line-through">
                  ${product.price.toFixed(2)}
                </span>
                <span className="text-xs font-semibold text-success">
                  -{product.discount}%
                </span>
              </div>
            )}
          </div>
          <button
            onClick={() => {
              onAddToCart(product);
            }}
            className="bg-gold text-primary px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold hover:bg-gold-hover transition-colors cursor-pointer"
          >
            Agregar
          </button>
        </div>
      </div>

      {product.imageUrl && (
        <div className="shrink-0 flex items-center">
          <Image
            loading="eager"
            src={product.imageUrl}
            alt={product.name}
            width={112}
            height={112}
            className="w-24 h-24 sm:w-28 sm:h-28 object-cover rounded-lg"
          />
        </div>
      )}
    </div>
  );
}
