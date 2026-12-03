"use client";

import { ClipboardList, CheckCircle, XCircle, DollarSign } from "lucide-react";
import { formatPrice } from "@/lib/format";
import type { OrderStats } from "@/types/order-stats";

interface OrderStatsCardsProps {
  stats: OrderStats | null;
}

export default function OrderStatsCards({ stats }: OrderStatsCardsProps) {
  if (!stats) return null;

  const pending = stats.groups.find((g) => g.status === "PENDING");
  const accepted = stats.groups.find((g) => g.status === "ACCEPTED");
  const rejected = stats.groups.find((g) => g.status === "REJECTED");

  const cards = [
    {
      label: "Total pedidos",
      value: stats.totalOrders,
      icon: ClipboardList,
      color: "text-foreground",
    },
    {
      label: "Pendientes",
      value: pending?.count ?? 0,
      icon: ClipboardList,
      color: "text-yellow-600",
    },
    {
      label: "Aceptados",
      value: accepted?.count ?? 0,
      icon: CheckCircle,
      color: "text-success",
    },
    {
      label: "Rechazados",
      value: rejected?.count ?? 0,
      icon: XCircle,
      color: "text-destructive",
    },
    {
      label: "Ingresos (aceptados)",
      value: formatPrice(accepted?.total ?? 0),
      icon: DollarSign,
      // --gold is for fills; as text only --gold-text is readable.
      color: "text-gold-text",
    },
  ];

  return (
    // On a phone the five cards are one swipeable strip, so the order list
    // still starts above the fold; from sm up they become a grid.
    <div className="flex gap-2 overflow-x-auto pb-1 mb-4 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:pb-0 sm:mb-6 lg:grid-cols-5">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-card border border-border rounded-lg p-3 sm:p-4 flex min-w-36 shrink-0 flex-col gap-1 sm:min-w-0"
        >
          <div className="flex items-center gap-2">
            <card.icon size={16} className={card.color} />
            <span className="text-xs text-muted-foreground">{card.label}</span>
          </div>
          <span className={`text-lg sm:text-xl font-bold tabular-nums whitespace-nowrap ${card.color}`}>
            {card.value}
          </span>
        </div>
      ))}
    </div>
  );
}
