"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { formatPrice } from "@/lib/format";
import { ORDER_STATUS_LABELS, ORDER_STATUS_COLORS } from "@/constants/orders";
import OrderStatusActions, {
  type OrderStatusChange,
} from "@/components/admin/orders/order-status-actions";
import type { Order } from "@/types/order";

interface OrderMobileCardProps {
  order: Order;
  itemsLabel: string;
  dateLabel: string;
  selected: boolean;
  onToggleSelect: () => void;
  statusUpdating: boolean;
  onStatusChange: (status: OrderStatusChange) => void;
}

/** One order as a card, for widths where the table would scroll sideways. */
export default function OrderMobileCard({
  order,
  itemsLabel,
  dateLabel,
  selected,
  onToggleSelect,
  statusUpdating,
  onStatusChange,
}: OrderMobileCardProps) {
  return (
    <div className="flex gap-3 rounded-lg border border-border bg-card p-4">
      <Checkbox
        checked={selected}
        onCheckedChange={onToggleSelect}
        aria-label={`Seleccionar pedido #${order.orderNumber}`}
        className="mt-1"
      />

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium text-foreground">
              <span className="font-mono text-sm text-muted-foreground">
                #{order.orderNumber}
              </span>{" "}
              {order.customerName || "—"}
            </p>
            <p className="text-xs text-muted-foreground">{dateLabel}</p>
          </div>
          <span
            className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ${
              ORDER_STATUS_COLORS[order.status]
            }`}
          >
            {ORDER_STATUS_LABELS[order.status]}
          </span>
        </div>

        <p className="line-clamp-2 text-sm text-muted-foreground">
          {itemsLabel}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {order.status === "PENDING" && (
            <OrderStatusActions
              orderNumber={order.orderNumber}
              disabled={statusUpdating}
              onChange={onStatusChange}
            />
          )}
          <p className="ml-auto font-semibold tabular-nums text-foreground">
            {formatPrice(order.total)}
          </p>
        </div>
      </div>
    </div>
  );
}
