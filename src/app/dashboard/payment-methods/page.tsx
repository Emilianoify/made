"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/admin/page-header";
import api from "@/lib/axios";
import { getApiErrorMessage } from "@/lib/api-error";
import { ERROR_MESSAGES } from "@/constants/error";
import { SUCCESS_MESSAGES } from "@/constants/success";
import type { PaymentMethod } from "@/types/payment-method";
import type { ApiResponse } from "@/types/api";

interface PMForm {
  name: string;
  active: boolean;
}

export default function PaymentMethodsPage() {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [form, setForm] = useState<PMForm>({ name: "", active: true });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchMethods = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<PaymentMethod[]>>(
        "/payment-methods"
      );
      if (res.data.success) {
        setMethods(res.data.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMethods();
  }, [fetchMethods]);

  function openCreate() {
    setEditing(null);
    setForm({ name: "", active: true });
    setError(null);
    setDialogOpen(true);
  }

  function openEdit(pm: PaymentMethod) {
    setEditing(pm);
    setForm({ name: pm.name, active: pm.active });
    setError(null);
    setDialogOpen(true);
  }

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);

    try {
      if (editing) {
        const res = await api.patch<ApiResponse<PaymentMethod>>(
          `/payment-methods/${editing.id}`,
          form
        );
        if (!res.data.success) {
          setError(res.data.error);
          return;
        }
      } else {
        const res = await api.post<ApiResponse<PaymentMethod>>(
          "/payment-methods",
          form
        );
        if (!res.data.success) {
          setError(res.data.error);
          return;
        }
      }
      setDialogOpen(false);
      fetchMethods();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este medio de pago?")) return;

    try {
      await api.delete(`/payment-methods/${id}`);
      fetchMethods();
    } catch {
      alert(ERROR_MESSAGES.DELETE_ERROR);
    }
  }

  if (loading) {
    return <p className="text-muted-foreground">Cargando medios de pago...</p>;
  }

  return (
    <div>
      <PageHeader
        title="Medios de pago"
        description="Gestioná los medios de pago disponibles"
        action={
          <Button onClick={openCreate}>
            <Plus size={16} data-icon="inline-start" />
            Nuevo medio
          </Button>
        }
      />

      <div className="border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead className="w-24">Estado</TableHead>
              <TableHead className="w-24 text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {methods.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="text-center text-muted-foreground py-8"
                >
                  No hay medios de pago. Creá el primero.
                </TableCell>
              </TableRow>
            )}
            {methods.map((pm) => (
              <TableRow key={pm.id}>
                <TableCell className="font-medium">{pm.name}</TableCell>
                <TableCell>
                  <Badge variant={pm.active ? "default" : "secondary"}>
                    {pm.active ? "Activo" : "Inactivo"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => openEdit(pm)}
                    >
                      <Pencil size={14} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => handleDelete(pm.id)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Editar medio de pago" : "Nuevo medio de pago"}
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4 mt-2">
            {error && (
              <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="pm-name">Nombre</Label>
              <Input
                id="pm-name"
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Ej. Efectivo, Mercado Pago..."
              />
            </div>

            <div className="flex items-center gap-3">
              <Switch
                checked={form.active}
                onCheckedChange={(active) =>
                  setForm((prev) => ({ ...prev, active }))
                }
              />
              <Label>Activo</Label>
            </div>

            <div className="flex justify-end gap-2 mt-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? SUCCESS_MESSAGES.SAVING : "Guardar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
