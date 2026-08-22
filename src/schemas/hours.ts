import { z } from "zod";
import { MAX_RANGES_PER_DAY } from "@/constants/hours";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * A serving window.
 *
 * Equal times are rejected. Under the storage rule `closeTime <= openTime`
 * means the window runs past midnight, so "14:00 to 14:00" would not be an
 * empty window — it would be an unbroken 24-hour one. That is never what
 * someone typing the same time twice meant.
 */
const timeRangeSchema = z
  .object({
    openTime: z.string().regex(timeRegex, "Formato de hora inválido (HH:MM)"),
    closeTime: z.string().regex(timeRegex, "Formato de hora inválido (HH:MM)"),
  })
  .refine((range) => range.openTime !== range.closeTime, {
    message: "La apertura y el cierre no pueden ser la misma hora",
    path: ["closeTime"],
  });

const rangesSchema = z
  .array(timeRangeSchema)
  .max(MAX_RANGES_PER_DAY, `Máximo ${MAX_RANGES_PER_DAY} franjas por día`);

const businessHoursDaySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    isOpen: z.boolean(),
    ranges: rangesSchema,
  })
  // A weekday marked open with no windows is closed in practice, and reads on
  // the dashboard as configured when it is not. Exceptions are different and
  // deliberately allow it — see below.
  .refine((day) => !day.isOpen || day.ranges.length > 0, {
    message: "Un día abierto necesita al menos una franja horaria",
    path: ["ranges"],
  });

export const bulkUpdateBusinessHoursSchema = z.object({
  hours: z
    .array(businessHoursDaySchema)
    .length(7, "Debe incluir los 7 días de la semana"),
});

const scheduleExceptionShape = z.object({
  date: z.iso.date("Fecha inválida (YYYY-MM-DD)"),
  isOpen: z.boolean(),
  // Unlike a weekday, an exception may be open with no windows of its own:
  // that is "we are open as usual on this date", and the regular weekly hours
  // answer for it. Requiring windows here would force the operator to retype
  // the normal schedule to say nothing changed.
  //
  // No default lives here. `.partial()` does NOT cancel a `.default()`, so a
  // default on the shared shape would reach the update schema below as an empty
  // array on every PATCH — see the comment there.
  ranges: rangesSchema,
  reason: z.string().optional(),
});

const closedExceptionHasNoRanges = (exception: {
  isOpen?: boolean;
  ranges?: unknown[];
}) => exception.isOpen !== false || !exception.ranges?.length;

const CLOSED_WITH_RANGES = {
  message: "Un día cerrado no puede tener franjas horarias",
  path: ["ranges"],
};

/** On a POST an absent `ranges` is simply an exception with no windows. */
export const createScheduleExceptionSchema = scheduleExceptionShape
  .extend({ ranges: rangesSchema.default([]) })
  .refine(closedExceptionHasNoRanges, CLOSED_WITH_RANGES);

/**
 * On a PATCH an absent `ranges` means "leave the windows alone", which is not
 * the same instruction as an empty array. `db/hours.ts` relies on that
 * distinction, so the field must stay genuinely optional here.
 *
 * It must therefore carry no default: `.partial()` wraps a defaulted field
 * rather than replacing it, so the default still fires when the key is absent
 * and every PATCH would arrive carrying `ranges: []` — which `updateException`
 * reads as "clear them" and which would erase the schedule of any exception
 * whose reason was edited.
 */
export const updateScheduleExceptionSchema = scheduleExceptionShape
  .partial()
  .refine(closedExceptionHasNoRanges, CLOSED_WITH_RANGES);
