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
import ActiveBadge from "@/components/admin/products/active-badge";
import api from "@/lib/axios";
import { getApiErrorMessage } from "@/lib/api-error";
import { crossesMidnight } from "@/lib/time-range";
import { DAY_NAMES } from "@/constants/days";
import {
  MAX_RANGES_PER_DAY,
  NEW_RANGE_OPEN_TIME,
  NEW_RANGE_CLOSE_TIME,
} from "@/constants/hours";
import { ERROR_MESSAGES } from "@/constants/error";
import { SUCCESS_MESSAGES } from "@/constants/success";
import type { BusinessHours, ScheduleException, TimeRange } from "@/types/hours";
import type { ApiResponse } from "@/types/api";

/** Windows are edited positionally and sent without ids; the server replaces them. */
interface RangeForm {
  openTime: string;
  closeTime: string;
}

interface HoursForm {
  dayOfWeek: number;
  isOpen: boolean;
  ranges: RangeForm[];
}

interface ExceptionForm {
  date: string;
  isOpen: boolean;
  ranges: RangeForm[];
  reason: string;
}

const EMPTY_EXCEPTION: ExceptionForm = {
  date: "",
  isOpen: false,
  ranges: [],
  reason: "",
};

function newRange(): RangeForm {
  return { openTime: NEW_RANGE_OPEN_TIME, closeTime: NEW_RANGE_CLOSE_TIME };
}

function toRangeForm(range: TimeRange): RangeForm {
  return { openTime: range.openTime, closeTime: range.closeTime };
}

/** A half-typed window is not a claim about midnight, so do not label it as one. */
function showsNextDayBadge(range: RangeForm): boolean {
  return Boolean(range.openTime && range.closeTime && crossesMidnight(range));
}

function formatRange(range: TimeRange): string {
  const suffix = crossesMidnight(range) ? " (+1)" : "";
  return `${range.openTime} — ${range.closeTime}${suffix}`;
}

// ─── Range editor ─────────────────────────────────────────

interface RangeListEditorProps {
  ranges: RangeForm[];
  disabled?: boolean;
  /** Blocks deleting the final window where one is mandatory. */
  requireAtLeastOne?: boolean;
  onChange: (index: number, field: keyof RangeForm, value: string) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}

function RangeListEditor({
  ranges,
  disabled = false,
  requireAtLeastOne = false,
  onChange,
  onAdd,
  onRemove,
}: RangeListEditorProps) {
  const atLimit = ranges.length >= MAX_RANGES_PER_DAY;
  const lastOneIsLocked = requireAtLeastOne && ranges.length === 1;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {ranges.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Sin franjas configuradas.
        </p>
      )}

      {ranges.map((range, index) => (
        // The +1 badge wraps below on narrow screens; the range itself never does.
        <div key={index} className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            {/* Fixed width that fits "23:00" plus the native picker icon. */}
            <Input
              type="time"
              aria-label="Apertura"
              value={range.openTime}
              disabled={disabled}
              onChange={(e) => onChange(index, "openTime", e.target.value)}
              className="w-[7.5rem] shrink-0"
            />
            <span className="text-sm text-muted-foreground">—</span>
            <Input
              type="time"
              aria-label="Cierre"
              value={range.closeTime}
              disabled={disabled}
              onChange={(e) => onChange(index, "closeTime", e.target.value)}
              className="w-[7.5rem] shrink-0"
            />

            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Quitar franja"
              disabled={disabled || lastOneIsLocked}
              onClick={() => onRemove(index)}
            >
              <Trash2 size={14} />
            </Button>
          </div>

          {showsNextDayBadge(range) && (
            <Badge variant="secondary" title="Cierra al día siguiente">
              +1 día
            </Badge>
          )}
        </div>
      ))}

      {!atLimit && (
        <Button
          variant="outline"
          size="sm"
          className="w-fit"
          disabled={disabled}
          onClick={onAdd}
        >
          <Plus size={14} data-icon="inline-start" />
          Agregar franja
        </Button>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────

export default function HoursPage() {
  const [hours, setHours] = useState<HoursForm[]>([]);
  const [hoursLoading, setHoursLoading] = useState(true);
  const [hoursSaving, setHoursSaving] = useState(false);
  const [hoursMsg, setHoursMsg] = useState<string | null>(null);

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
            isOpen: h.isOpen,
            ranges: h.ranges.map(toRangeForm),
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

  // ─── Business hours handlers ──────────────────────────

  function mutateDay(dayOfWeek: number, change: (day: HoursForm) => HoursForm) {
    setHours((prev) =>
      prev.map((day) => (day.dayOfWeek === dayOfWeek ? change(day) : day))
    );
    setHoursMsg(null);
  }

  function setDayOpen(dayOfWeek: number, isOpen: boolean) {
    mutateDay(dayOfWeek, (day) => ({
      ...day,
      isOpen,
      // Turning a day on with nothing configured would fail validation on
      // save, so give it something editable rather than an error later.
      ranges: isOpen && day.ranges.length === 0 ? [newRange()] : day.ranges,
    }));
  }

  function changeDayRange(
    dayOfWeek: number,
    index: number,
    field: keyof RangeForm,
    value: string
  ) {
    mutateDay(dayOfWeek, (day) => ({
      ...day,
      ranges: day.ranges.map((range, i) =>
        i === index ? { ...range, [field]: value } : range
      ),
    }));
  }

  function addDayRange(dayOfWeek: number) {
    mutateDay(dayOfWeek, (day) => ({
      ...day,
      ranges: [...day.ranges, newRange()],
    }));
  }

  function removeDayRange(dayOfWeek: number, index: number) {
    mutateDay(dayOfWeek, (day) => ({
      ...day,
      ranges: day.ranges.filter((_, i) => i !== index),
    }));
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
      ranges: ex.ranges.map(toRangeForm),
      reason: ex.reason ?? "",
    });
    setExError(null);
    setExDialogOpen(true);
  }

  function changeExRange(index: number, field: keyof RangeForm, value: string) {
    setExForm((prev) => ({
      ...prev,
      ranges: prev.ranges.map((range, i) =>
        i === index ? { ...range, [field]: value } : range
      ),
    }));
  }

  async function handleExSubmit() {
    setExError(null);
    setExSubmitting(true);

    try {
      const payload = {
        date: exForm.date,
        isOpen: exForm.isOpen,
        // A closed date cannot carry windows, and the server rejects that
        // combination rather than quietly ignoring it.
        ranges: exForm.isOpen ? exForm.ranges : [],
        reason: exForm.reason || undefined,
      };

      const res = editingEx
        ? await api.patch<ApiResponse<ScheduleException>>(
            `/hours/exceptions/${editingEx.id}`,
            payload
          )
        : await api.post<ApiResponse<ScheduleException>>(
            "/hours/exceptions",
            payload
          );

      if (!res.data.success) {
        setExError(res.data.error);
        return;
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

      {/* ── Business hours ─────────────────────────────── */}
      <section className="mb-8">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Horario semanal
        </h2>

        <p className="mb-4 text-sm text-muted-foreground">
          Un día puede tener varias franjas. Si el cierre es anterior a la
          apertura, la franja termina al día siguiente — 20:00 a 02:00 se marca
          con <span className="font-medium text-foreground">+1 día</span>.
        </p>

        {/* One compact row per day: name + switch, then its windows (inline from md). */}
        <div className="divide-y divide-border rounded-lg border border-border bg-card">
          {hours.map((day) => (
            <div
              key={day.dayOfWeek}
              className="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:gap-6"
            >
              <div className="flex items-center justify-between md:w-52 md:shrink-0">
                <span className="font-medium">{DAY_NAMES[day.dayOfWeek]}</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {day.isOpen ? "Abierto" : "Cerrado"}
                  </span>
                  <Switch
                    checked={day.isOpen}
                    aria-label={`Abierto los ${DAY_NAMES[day.dayOfWeek]}`}
                    onCheckedChange={(checked) =>
                      setDayOpen(day.dayOfWeek, checked)
                    }
                  />
                </div>
              </div>

              <div className="md:flex-1">
                <RangeListEditor
                  ranges={day.ranges}
                  disabled={!day.isOpen}
                  requireAtLeastOne={day.isOpen}
                  onChange={(index, field, value) =>
                    changeDayRange(day.dayOfWeek, index, field, value)
                  }
                  onAdd={() => addDayRange(day.dayOfWeek)}
                  onRemove={(index) => removeDayRange(day.dayOfWeek, index)}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Sticks to the bottom of the scroll area while the week is on screen,
            so saving never means scrolling back up past seven days. */}
        <div className="sticky bottom-0 z-10 mt-3 flex items-center justify-end gap-3 rounded-lg border border-border bg-background/95 px-4 py-3 backdrop-blur">
          {hoursMsg && (
            <span className="text-sm text-muted-foreground">{hoursMsg}</span>
          )}
          <Button onClick={saveHours} disabled={hoursSaving}>
            <Save size={14} data-icon="inline-start" />
            {hoursSaving ? SUCCESS_MESSAGES.SAVING : "Guardar"}
          </Button>
        </div>
      </section>

      <Separator className="mb-8" />

      {/* ── Schedule exceptions ────────────────────────── */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-foreground">Excepciones</h2>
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
                    <ActiveBadge
                      active={ex.isOpen}
                      activeLabel="Abierto"
                      inactiveLabel="Cerrado"
                    />
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {!ex.isOpen
                      ? "—"
                      : ex.ranges.length === 0
                        ? "Horario habitual"
                        : ex.ranges.map(formatRange).join(" · ")}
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

      {/* ── Exception dialog ──────────────────────────── */}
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
              <div className="flex flex-col gap-2">
                <Label>Franjas horarias</Label>
                <RangeListEditor
                  ranges={exForm.ranges}
                  onChange={changeExRange}
                  onAdd={() =>
                    setExForm((prev) => ({
                      ...prev,
                      ranges: [...prev.ranges, newRange()],
                    }))
                  }
                  onRemove={(index) =>
                    setExForm((prev) => ({
                      ...prev,
                      ranges: prev.ranges.filter((_, i) => i !== index),
                    }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Sin franjas, este día usa el horario habitual de la semana.
                </p>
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
              <Button variant="outline" onClick={() => setExDialogOpen(false)}>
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
