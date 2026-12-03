"use client";

import { CheckCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export type OrderStatusChange = "ACCEPTED" | "REJECTED";

interface OrderStatusActionsProps {
  orderNumber: number;
  disabled: boolean;
  onChange: (status: OrderStatusChange) => void;
}

/** Accept/reject for one pending order, so it does not need the bulk bar. */
export default function OrderStatusActions({
  orderNumber,
  disabled,
  onChange,
}: OrderStatusActionsProps) {
  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={disabled}
        onClick={() => onChange("ACCEPTED")}
        aria-label={`Aceptar pedido #${orderNumber}`}
      >
        <CheckCircle size={14} data-icon="inline-start" />
        Aceptar
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={disabled}
        onClick={() => onChange("REJECTED")}
        aria-label={`Rechazar pedido #${orderNumber}`}
      >
        <XCircle size={14} data-icon="inline-start" />
        Rechazar
      </Button>
    </div>
  );
}
