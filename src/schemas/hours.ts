import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const updateBusinessHoursSchema = z.object({
  openTime: z.string().regex(timeRegex, "Formato de hora inválido (HH:MM)"),
  closeTime: z.string().regex(timeRegex, "Formato de hora inválido (HH:MM)"),
  isOpen: z.boolean(),
});

export const bulkUpdateBusinessHoursSchema = z.object({
  hours: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        openTime: z.string().regex(timeRegex, "Formato de hora inválido (HH:MM)"),
        closeTime: z.string().regex(timeRegex, "Formato de hora inválido (HH:MM)"),
        isOpen: z.boolean(),
      })
    )
    .length(7, "Debe incluir los 7 días de la semana"),
});

export const createScheduleExceptionSchema = z.object({
  date: z.iso.date("Fecha inválida (YYYY-MM-DD)"),
  isOpen: z.boolean(),
  openTime: z.string().regex(timeRegex, "Formato de hora inválido (HH:MM)").optional(),
  closeTime: z.string().regex(timeRegex, "Formato de hora inválido (HH:MM)").optional(),
  reason: z.string().optional(),
});

export const updateScheduleExceptionSchema = createScheduleExceptionSchema.partial();
