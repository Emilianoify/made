"use client";

import { Trash2 } from "lucide-react";
import Image from "next/image";
import type { CartItem } from "@/types/cart";

interface CartItemRowProps {
  item: CartItem;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemove: (productId: string) => void;
}

export default function CartItemRow({
  item,
  onUpdateQty,
  onRemove,
}: CartItemRowProps) {
  const subtotal = item.finalPrice * item.qty;

  return (
    <div className="flex items-center gap-3 py-3 border-b border-border">
      {item.imageUrl && (
        <Image
          loading="eager"
          src={item.imageUrl}
          alt={item.name}
          width={56}
          height={56}
          className="w-14 h-14 rounded-lg object-cover shrink-0"
        />
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">
          {item.name}
        </p>
        <p className="text-sm text-muted-foreground">${subtotal.toFixed(2)}</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onUpdateQty(item.productId, item.qty - 1)}
          className="w-7 h-7 rounded-full bg-card border border-border flex items-center justify-center text-foreground hover:bg-border transition-colors cursor-pointer"
        >
          -
        </button>
        <span className="text-sm font-medium w-5 text-center">{item.qty}</span>
        <button
          onClick={() => onUpdateQty(item.productId, item.qty + 1)}
          className="w-7 h-7 rounded-full bg-card border border-border flex items-center justify-center text-foreground hover:bg-border transition-colors cursor-pointer"
        >
          +
        </button>
      </div>
      <button
        onClick={() => onRemove(item.productId)}
        className="text-muted-foreground hover:text-destructive transition-colors cursor-pointer ml-1"
        aria-label={`Eliminar ${item.name}`}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}
