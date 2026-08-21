"use client";

import { useState, useEffect, useCallback } from "react";
import { Save, Plus, Pencil, Trash2 } from "lucide-react";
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
import { Separator } from "@/components/ui/separator";
import PageHeader from "@/components/admin/page-header";
import api from "@/lib/axios";
import { getApiErrorMessage } from "@/lib/api-error";
import { DAY_NAMES } from "@/constants/days";
import { ERROR_MESSAGES } from "@/constants/error";
import { SUCCESS_MESSAGES } from "@/constants/success";
import type { BusinessHours, ScheduleException } from "@/types/hours";
import type { ApiResponse } from "@/types/api";

interface HoursForm {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  isOpen: boolean;
}

interface ExceptionForm {
  date: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  reason: string;
}

const EMPTY_EXCEPTION: ExceptionForm = {
  date: "",
  isOpen: false,
  openTime: "",
  closeTime: "",
  reason: "",
};

export default function HoursPage() {
  // Business hours state
  const [hours, setHours] = useState<HoursForm[]>([]);
  const [hoursLoading, setHoursLoading] = useState(true);
  const [hoursSaving, setHoursSaving] = useState(false);
  const [hoursMsg, setHoursMsg] = useState<string | null>(null);

  // Exceptions state
  const [exceptions, setExceptions] = useState<ScheduleException[]>([]);
  const [exceptionsLoading, setExceptionsLoading] = useState(true);
  const [exDialogOpen, setExDialogOpen] = useState(false);
  const [editingEx, setEditingEx] = useState<ScheduleException | null>(null);
  const [exForm, setExForm] = useState<ExceptionForm>(EMPTY_EXCEPTION);
  const [exSubmitting, setExSubmitting] = useState(false);
  const [exError, setExError] = useState<string | null>(null);

  // ─── Fetch ────────────────────────────────────────────

  const fetchHours = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<BusinessHours[]>>("/hours");
      if (res.data.success) {
        setHours(
          res.data.data.map((h) => ({
            dayOfWeek: h.dayOfWeek,
            openTime: h.openTime,
            closeTime: h.closeTime,
            isOpen: h.isOpen,
          }))
        );
      }
    } finally {
      setHoursLoading(false);
    }
  }, []);

  const fetchExceptions = useCallback(async () => {
    try {
      const res = await api.get<ApiResponse<ScheduleException[]>>(
        "/hours/exceptions"
      );
      if (res.data.success) {
        setExceptions(res.data.data);
      }
    } finally {
      setExceptionsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHours();
    fetchExceptions();
  }, [fetchHours, fetchExceptions]);

  // ─── Business Hours handlers ──────────────────────────

  function updateHour(dayOfWeek: number, field: keyof HoursForm, value: string | boolean) {
    setHours((prev) =>
      prev.map((h) =>
        h.dayOfWeek === dayOfWeek ? { ...h, [field]: value } : h
      )
    );
    setHoursMsg(null);
  }

  async function saveHours() {
    setHoursSaving(true);
    setHoursMsg(null);

    try {
      const res = await api.put<ApiResponse<BusinessHours[]>>("/hours", {
        hours,
      });
      if (res.data.success) {
        setHoursMsg(SUCCESS_MESSAGES.HOURS_SAVED);
      } else {
        setHoursMsg(res.data.error);
      }
    } catch (err) {
      setHoursMsg(getApiErrorMessage(err));
    } finally {
      setHoursSaving(false);
    }
  }

  // ─── Exception handlers ───────────────────────────────

  function openCreateException() {
    setEditingEx(null);
    setExForm(EMPTY_EXCEPTION);
    setExError(null);
    setExDialogOpen(true);
  }

  function openEditException(ex: ScheduleException) {
    setEditingEx(ex);
    setExForm({
      date: ex.date,
      isOpen: ex.isOpen,
      openTime: ex.openTime ?? "",
      closeTime: ex.closeTime ?? "",
      reason: ex.reason ?? "",
    });
    setExError(null);
    setExDialogOpen(true);
  }

  async function handleExSubmit() {
    setExError(null);
    setExSubmitting(true);

    try {
      const payload = {
        date: exForm.date,
        isOpen: exForm.isOpen,
        openTime: exForm.openTime || undefined,
        closeTime: exForm.closeTime || undefined,
        reason: exForm.reason || undefined,
      };

      if (editingEx) {
        const res = await api.patch<ApiResponse<ScheduleException>>(
          `/hours/exceptions/${editingEx.id}`,
          payload
        );
        if (!res.data.success) {
          setExError(res.data.error);
          return;
        }
      } else {
        const res = await api.post<ApiResponse<ScheduleException>>(
          "/hours/exceptions",
          payload
        );
        if (!res.data.success) {
          setExError(res.data.error);
          return;
        }
      }
      setExDialogOpen(false);
      fetchExceptions();
    } catch (err) {
      setExError(getApiErrorMessage(err));
    } finally {
      setExSubmitting(false);
    }
  }

  async function handleDeleteException(id: string) {
    if (!confirm("¿Eliminar esta excepción?")) return;

    try {
      await api.delete(`/hours/exceptions/${id}`);
      fetchExceptions();
    } catch {
      alert(ERROR_MESSAGES.DELETE_ERROR);
    }
  }

  function formatExDate(dateStr: string): string {
    const [year, month, day] = dateStr.split("-");
    return `${day}/${month}/${year}`;
  }

  // ─── Render ───────────────────────────────────────────

  if (hoursLoading || exceptionsLoading) {
    return <p className="text-muted-foreground">Cargando horarios...</p>;
  }

  return (
    <div>
      <PageHeader
        title="Horarios"
        description="Configurá los horarios de atención y excepciones"
      />

      {/* ── Business Hours ─────────────────────────────── */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-foreground">
            Horario semanal
          </h2>
          <div className="flex items-center gap-3">
            {hoursMsg && (
              <span className="text-sm text-muted-foreground">{hoursMsg}</span>
            )}
            <Button onClick={saveHours} disabled={hoursSaving} size="sm">
              <Save size={14} data-icon="inline-start" />
              {hoursSaving ? SUCCESS_MESSAGES.SAVING : "Guardar"}
            </Button>
          </div>
        </div>

        <div className="border border-border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-32">Día</TableHead>
                <TableHead className="w-32">Apertura</TableHead>
                <TableHead className="w-32">Cierre</TableHead>
                <TableHead className="w-24">Abierto</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {hours.map((h) => (
                <TableRow key={h.dayOfWeek}>
                  <TableCell className="font-medium">
                    {DAY_NAMES[h.dayOfWeek]}
                  </TableCell>
                  <TableCell>
                    <Input
                      type="time"
                      value={h.openTime}
                      onChange={(e) =>
                        updateHour(h.dayOfWeek, "openTime", e.target.value)
                      }
                      className="w-28"
                      disabled={!h.isOpen}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="time"
                      value={h.closeTime}
                      onChange={(e) =>
                        updateHour(h.dayOfWeek, "closeTime", e.target.value)
                      }
                      className="w-28"
                      disabled={!h.isOpen}
                    />
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={h.isOpen}
                      onCheckedChange={(checked) =>
                        updateHour(h.dayOfWeek, "isOpen", checked)
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <Separator className="mb-8" />

      {/* ── Schedule Exceptions ────────────────────────── */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-foreground">
            Excepciones
          </h2>
          <Button onClick={openCreateException} size="sm">
            <Plus size={14} data-icon="inline-start" />
            Nueva excepción
          </Button>
        </div>

        <div className="border border-border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead className="w-24">Estado</TableHead>
                <TableHead>Horario</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead className="w-24 text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {exceptions.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-center text-muted-foreground py-8"
                  >
                    No hay excepciones programadas.
                  </TableCell>
                </TableRow>
              )}
              {exceptions.map((ex) => (
                <TableRow key={ex.id}>
                  <TableCell className="font-medium">
                    {formatExDate(ex.date)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={ex.isOpen ? "default" : "secondary"}>
                      {ex.isOpen ? "Abierto" : "Cerrado"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {ex.isOpen && ex.openTime && ex.closeTime
                      ? `${ex.openTime} — ${ex.closeTime}`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {ex.reason || "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => openEditException(ex)}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => handleDeleteException(ex.id)}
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
      </section>

      {/* ── Exception Dialog ──────────────────────────── */}
      <Dialog open={exDialogOpen} onOpenChange={setExDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingEx ? "Editar excepción" : "Nueva excepción"}
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4 mt-2">
            {exError && (
              <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                {exError}
              </p>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="ex-date">Fecha</Label>
              <Input
                id="ex-date"
                type="date"
                value={exForm.date}
                onChange={(e) =>
                  setExForm((prev) => ({ ...prev, date: e.target.value }))
                }
              />
            </div>

            <div className="flex items-center gap-3">
              <Switch
                checked={exForm.isOpen}
                onCheckedChange={(isOpen) =>
                  setExForm((prev) => ({ ...prev, isOpen }))
                }
              />
              <Label>Abierto este día</Label>
            </div>

            {exForm.isOpen && (
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="ex-open">Apertura</Label>
                  <Input
                    id="ex-open"
                    type="time"
                    value={exForm.openTime}
                    onChange={(e) =>
                      setExForm((prev) => ({
                        ...prev,
                        openTime: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="ex-close">Cierre</Label>
                  <Input
                    id="ex-close"
                    type="time"
                    value={exForm.closeTime}
                    onChange={(e) =>
                      setExForm((prev) => ({
                        ...prev,
                        closeTime: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="ex-reason">Motivo (opcional)</Label>
              <Input
                id="ex-reason"
                value={exForm.reason}
                onChange={(e) =>
                  setExForm((prev) => ({ ...prev, reason: e.target.value }))
                }
                placeholder="Ej. Feriado, vacaciones..."
              />
            </div>

            <div className="flex justify-end gap-2 mt-2">
              <Button
                variant="outline"
                onClick={() => setExDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button onClick={handleExSubmit} disabled={exSubmitting}>
                {exSubmitting ? SUCCESS_MESSAGES.SAVING : "Guardar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
