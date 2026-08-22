"use client";

import { Clock } from "lucide-react";
import type { StoreStatus } from "@/types/hours";

interface StoreClosedBannerProps {
  status: StoreStatus;
}

export default function StoreClosedBanner({ status }: StoreClosedBannerProps) {
  if (status.isOpen) return null;

  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-xl border border-destructive/25 bg-destructive/8 p-4"
    >
      <Clock className="shrink-0 text-destructive" size={24} aria-hidden="true" />
      <div>
        <p className="font-semibold text-foreground">
          Estamos cerrados en este momento
        </p>
        <p className="text-sm text-muted-foreground">
          {status.reason}
          {status.opensAt && ` · Abrimos a las ${status.opensAt}`}
        </p>
        {/* Browsing while closed is normal; say the cart survives so it is worth filling. */}
        <p className="mt-1 text-sm text-muted-foreground">
          Podés armar tu pedido igual — te lo guardamos para cuando abramos.
        </p>
      </div>
    </div>
  );
}
