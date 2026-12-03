"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle,
  ClipboardList,
  TrendingDown,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import api from "@/lib/axios";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types/api";
import type {
  AdminDashboardSummary,
  DashboardPendingOrder,
  DashboardSummary as Summary,
} from "@/types/dashboard";

interface DashboardSummaryProps {
  /** Layout only: the API decides whether money is in the response. */
  isAdmin: boolean;
}

interface Kpi {
  label: string;
  value: string;
  icon: LucideIcon;
  hint?: React.ReactNode;
}

const ORDER_TIME = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function hasSales(summary: Summary): summary is AdminDashboardSummary {
  return "salesThisMonth" in summary;
}

function SalesChange({ pct }: { pct: number | null }) {
  if (pct === null) {
    return <span className="text-muted-foreground">Sin ventas el mes pasado</span>;
  }

  const rounded = Math.round(pct);
  if (rounded === 0) {
    return <span className="text-muted-foreground">Igual que el mes pasado</span>;
  }

  const up = rounded > 0;
  const Icon = up ? TrendingUp : TrendingDown;

  return (
    <span className={cn("inline-flex items-center gap-1", up ? "text-success" : "text-destructive")}>
      <Icon size={14} />
      {up ? "+" : "−"}
      {Math.abs(rounded)}% vs. mes pasado
    </span>
  );
}

function kpisFor(summary: Summary): Kpi[] {
  const pending: Kpi = {
    label: "Pedidos pendientes",
    value: String(summary.pendingOrders),
    icon: ClipboardList,
  };
  const today: Kpi = {
    label: "Pedidos de hoy",
    value: String(summary.ordersToday),
    icon: CalendarDays,
  };

  if (!hasSales(summary)) {
    return [
      pending,
      today,
      { label: "Aceptados hoy", value: String(summary.acceptedToday), icon: CheckCircle },
    ];
  }

  return [
    {
      label: "Ventas este mes",
      value: formatPrice(summary.salesThisMonth),
      icon: Wallet,
      hint: <SalesChange pct={summary.salesChangePct} />,
    },
    {
      label: "Ventas mes pasado",
      value: formatPrice(summary.salesLastMonth),
      icon: CalendarCheck,
    },
    pending,
    today,
  ];
}

// Two per row on phones so the pending list stays near the top of the screen.
const KPI_GRID = "grid grid-cols-2 gap-3 lg:grid-cols-4";

function KpiCard({ kpi }: { kpi: Kpi }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground sm:text-sm">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-gold-soft text-gold-text sm:size-7">
          <kpi.icon size={16} />
        </span>
        <span className="min-w-0 leading-tight">{kpi.label}</span>
      </div>
      <span className="text-lg font-bold tabular-nums text-foreground sm:text-2xl">{kpi.value}</span>
      {kpi.hint && <span className="text-xs">{kpi.hint}</span>}
    </div>
  );
}

function PendingList({ orders }: { orders: Array<DashboardPendingOrder & { total?: number }> }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="font-semibold text-foreground">Pedidos pendientes</h2>
        <Link href="/dashboard/orders" className="text-sm font-medium text-gold-text hover:underline">
          Ver todos
        </Link>
      </div>

      {orders.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
          No hay pedidos pendientes. ¡Estás al día!
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {orders.map((order) => (
            <li key={order.id}>
              <Link
                href="/dashboard/orders"
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted"
              >
                <span className="font-mono text-sm font-medium text-foreground">#{order.orderNumber}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                  {order.customerName ?? "Sin nombre"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {ORDER_TIME.format(new Date(order.createdAt))}
                </span>
                {order.total !== undefined && (
                  <span className="text-sm font-medium text-foreground">{formatPrice(order.total)}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SummarySkeleton({ isAdmin }: DashboardSummaryProps) {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Cargando resumen">
      <div className={KPI_GRID}>
        {Array.from({ length: isAdmin ? 4 : 3 }, (_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-lg border border-border bg-card sm:h-28" />
        ))}
      </div>
      <div className="h-48 animate-pulse rounded-lg border border-border bg-card" />
    </div>
  );
}

export default function DashboardSummary({ isAdmin }: DashboardSummaryProps) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    api
      .get<ApiResponse<Summary>>("/dashboard/summary")
      .then((res) => {
        if (cancelled) return;
        if (res.data.success) setSummary(res.data.data);
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) {
    return (
      <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
        No pudimos cargar el resumen. Recargá la página para intentar de nuevo.
      </p>
    );
  }

  if (!summary) return <SummarySkeleton isAdmin={isAdmin} />;

  return (
    <div className="flex flex-col gap-6">
      <div className={KPI_GRID}>
        {kpisFor(summary).map((kpi) => (
          <KpiCard key={kpi.label} kpi={kpi} />
        ))}
      </div>
      <PendingList orders={summary.recentPending} />
    </div>
  );
}
