"use client";

import { Clock } from "lucide-react";
import type { StoreStatus } from "@/types/hours";

interface StoreClosedBannerProps {
  status: StoreStatus;
}

export default function StoreClosedBanner({ status }: StoreClosedBannerProps) {
  if (status.isOpen) return null;

  return (
    <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-4 flex items-center gap-3">
      <Clock className="text-destructive shrink-0" size={24} />
      <div>
        <p className="font-semibold text-foreground">
          Estamos cerrados en este momento
        </p>
        <p className="text-sm text-muted-foreground">
          {status.reason}
          {status.opensAt && ` · Abrimos a las ${status.opensAt}`}
        </p>
      </div>
    </div>
  );
}
