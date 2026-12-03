"use client";

import { useState, useEffect, useCallback } from "react";
import { CheckCircle, XCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PageHeader from "@/components/admin/page-header";
import OrderStatsCards from "@/components/admin/order-stats-cards";
import OrderMobileCard from "@/components/admin/orders/order-mobile-card";
import OrderStatusActions, {
  type OrderStatusChange,
} from "@/components/admin/orders/order-status-actions";
import { useSession } from "@/hooks/use-session";
import api from "@/lib/axios";
import { formatPrice } from "@/lib/format";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_COLORS,
  DEFAULT_PAGE_SIZE,
} from "@/constants/orders";
import { ERROR_MESSAGES } from "@/constants/error";
import type { Order, PaginatedData, OrderStats } from "@/types";
import type { ApiResponse } from "@/types/api";
import type { OrderItem } from "@/types/order";
import type { OrderStatus } from "@/generated/prisma/enums";

export default function OrdersPage() {
  const { isAdmin } = useSession();
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<OrderStats | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // One status request at a time, from the bulk bar or a single order.
  const [statusUpdating, setStatusUpdating] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<PaginatedData<Order>>>(
        `/orders?page=${page}&pageSize=${DEFAULT_PAGE_SIZE}`
      );
      if (res.data.success) {
        setOrders(res.data.data.items);
        setTotalPages(res.data.data.totalPages);
        setTotal(res.data.data.total);
      }
    } finally {
      setLoading(false);
    }
  }, [page]);

  // Revenue totals are the owner's. Asking for them as an EMPLEADO earns a 403
  // the page can do nothing with, so it does not ask — and still catches, since
  // a role can change between this render and the response.
  const fetchStats = useCallback(async () => {
    if (!isAdmin) return;

    try {
      const res = await api.get<ApiResponse<OrderStats>>("/orders/stats");
      if (res.data.success) {
        setStats(res.data.data);
      }
    } catch {
      setStats(null);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchOrders();
    // Both fetchers only set state after their awaited request settles, never
    // synchronously in the effect body.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchStats();
  }, [fetchOrders, fetchStats]);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selected.size === orders.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(orders.map((o) => o.id)));
    }
  }

  async function updateStatus(ids: string[], status: OrderStatusChange) {
    setStatusUpdating(true);

    try {
      const res = await api.patch<ApiResponse<{ count: number }>>(
        "/orders/bulk-status",
        { ids, status }
      );
      if (res.data.success) {
        // Only the updated orders leave the selection; a single-order action
        // keeps the rest of a bulk selection intact.
        setSelected((prev) => {
          const next = new Set(prev);
          for (const id of ids) next.delete(id);
          return next;
        });
        fetchOrders();
        fetchStats();
      }
    } catch {
      alert(ERROR_MESSAGES.UPDATE_ERROR);
    } finally {
      setStatusUpdating(false);
    }
  }

  function handleBulkUpdate(status: OrderStatusChange) {
    if (selected.size === 0) return;
    updateStatus(Array.from(selected), status);
  }

  function formatDate(iso: string): string {
    return new Date(iso).toLocaleString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatItems(items: OrderItem[]): string {
    return items.map((i) => `${i.qty}x ${i.name}`).join(", ");
  }

  if (loading) {
    return <p className="text-muted-foreground">Cargando pedidos...</p>;
  }

  return (
    <div>
      <PageHeader
        title="Pedidos"
        description={`${total} ${total === 1 ? "pedido" : "pedidos"} en total`}
      />

      {isAdmin && <OrderStatsCards stats={stats} />}

      {/* Bulk actions */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-4 p-3 bg-card border border-border rounded-lg">
          <span className="text-sm text-muted-foreground">
            {selected.size} seleccionado{selected.size > 1 ? "s" : ""}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleBulkUpdate("ACCEPTED")}
            disabled={statusUpdating}
          >
            <CheckCircle size={14} data-icon="inline-start" />
            Aceptar
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleBulkUpdate("REJECTED")}
            disabled={statusUpdating}
          >
            <XCircle size={14} data-icon="inline-start" />
            Rechazar
          </Button>
        </div>
      )}

      {/* Below md: one card per order; the table would scroll sideways */}
      <div className="flex flex-col gap-3 md:hidden">
        {orders.length === 0 ? (
          <p className="rounded-lg border border-border py-8 text-center text-sm text-muted-foreground">
            No hay pedidos.
          </p>
        ) : (
          <label className="flex items-center gap-3 px-4 text-sm text-muted-foreground">
            <Checkbox
              checked={selected.size === orders.length}
              onCheckedChange={toggleSelectAll}
            />
            Seleccionar todos
          </label>
        )}
        {orders.map((order) => (
          <OrderMobileCard
            key={order.id}
            order={order}
            itemsLabel={formatItems(order.items)}
            dateLabel={formatDate(order.createdAt)}
            selected={selected.has(order.id)}
            onToggleSelect={() => toggleSelect(order.id)}
            statusUpdating={statusUpdating}
            onStatusChange={(status) => updateStatus([order.id], status)}
          />
        ))}
      </div>

      <div className="hidden md:block border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={orders.length > 0 && selected.size === orders.length}
                  onCheckedChange={toggleSelectAll}
                />
              </TableHead>
              <TableHead className="w-16">#</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Productos</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="w-28">Estado</TableHead>
              <TableHead className="w-36">Fecha</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                  No hay pedidos.
                </TableCell>
              </TableRow>
            )}
            {orders.map((order) => (
              <TableRow key={order.id}>
                <TableCell>
                  <Checkbox
                    checked={selected.has(order.id)}
                    onCheckedChange={() => toggleSelect(order.id)}
                  />
                </TableCell>
                <TableCell className="font-mono text-sm">
                  {order.orderNumber}
                </TableCell>
                <TableCell className="text-sm">
                  {order.customerName || "—"}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground max-w-xs truncate">
                  {formatItems(order.items)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPrice(order.total)}
                </TableCell>
                <TableCell>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      ORDER_STATUS_COLORS[order.status as OrderStatus]
                    }`}
                  >
                    {ORDER_STATUS_LABELS[order.status as OrderStatus]}
                  </span>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {formatDate(order.createdAt)}
                </TableCell>
                <TableCell>
                  {order.status === "PENDING" && (
                    <div className="flex justify-end">
                      <OrderStatusActions
                        orderNumber={order.orderNumber}
                        disabled={statusUpdating}
                        onChange={(status) => updateStatus([order.id], status)}
                      />
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-sm text-muted-foreground">
            Página {page} de {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft size={14} />
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Siguiente
              <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
