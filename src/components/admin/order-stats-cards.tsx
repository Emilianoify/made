"use client";

import { ClipboardList, CheckCircle, XCircle, DollarSign } from "lucide-react";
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
      value: `$${(accepted?.total ?? 0).toFixed(2)}`,
      icon: DollarSign,
      color: "text-gold",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-card border border-border rounded-lg p-4 flex flex-col gap-1"
        >
          <div className="flex items-center gap-2">
            <card.icon size={16} className={card.color} />
            <span className="text-xs text-muted-foreground">{card.label}</span>
          </div>
          <span className={`text-xl font-bold ${card.color}`}>
            {card.value}
          </span>
        </div>
      ))}
    </div>
  );
}
