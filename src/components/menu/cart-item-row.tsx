"use client";

import { Trash2, Minus, Plus } from "lucide-react";
import Image from "next/image";
import type { CartItem } from "@/types/cart";
import { formatPrice } from "@/lib/format";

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

  const stepperClass =
    "flex size-8 cursor-pointer items-center justify-center rounded-full border border-input text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40";

  return (
    <div className="flex items-center gap-3 border-b border-border py-3">
      {item.imageUrl && (
        <Image
          loading="eager"
          src={item.imageUrl}
          alt=""
          width={56}
          height={56}
          className="size-14 shrink-0 rounded-lg object-cover"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {item.name}
        </p>
        <p className="text-sm tabular-nums text-muted-foreground">
          {formatPrice(subtotal)}
          {item.qty > 1 && (
            <span className="text-xs"> · {formatPrice(item.finalPrice)} c/u</span>
          )}
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onUpdateQty(item.productId, item.qty - 1)}
          className={stepperClass}
          aria-label={
            item.qty === 1
              ? `Quitar ${item.name} del pedido`
              : `Quitar una unidad de ${item.name}`
          }
        >
          <Minus size={14} strokeWidth={3} />
        </button>
        <span
          className="w-6 text-center text-sm font-semibold tabular-nums"
          aria-label={`Cantidad de ${item.name}`}
        >
          {item.qty}
        </span>
        <button
          onClick={() => onUpdateQty(item.productId, item.qty + 1)}
          className={stepperClass}
          aria-label={`Agregar una unidad de ${item.name}`}
        >
          <Plus size={14} strokeWidth={3} />
        </button>
      </div>
      <button
        onClick={() => onRemove(item.productId)}
        className="ml-1 cursor-pointer p-1 text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        aria-label={`Eliminar ${item.name} del pedido`}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}
