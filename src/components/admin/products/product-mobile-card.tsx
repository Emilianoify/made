"use client";

import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import ActiveBadge from "@/components/admin/products/active-badge";
import { formatPrice } from "@/lib/format";
import type { Product } from "@/types/product";

interface ProductMobileCardProps {
  product: Product;
  categoryName: string;
  onEdit: () => void;
  onDelete: () => void;
}

/** One product as a card, for widths where the table would scroll sideways. */
export default function ProductMobileCard({
  product,
  categoryName,
  onEdit,
  onDelete,
}: ProductMobileCardProps) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-foreground">{product.name}</p>
          <p className="text-sm text-muted-foreground">{categoryName}</p>
        </div>
        <ActiveBadge active={product.active} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="font-semibold tabular-nums text-foreground">
            {formatPrice(product.price)}
          </span>
          {product.discount ? (
            <Badge variant="secondary">-{product.discount}%</Badge>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Pencil data-icon="inline-start" />
            Editar
          </Button>
          <Button variant="destructive" size="sm" onClick={onDelete}>
            <Trash2 data-icon="inline-start" />
            Eliminar
          </Button>
        </div>
      </div>
    </div>
  );
}
