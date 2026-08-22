import { prisma } from "@/lib/prisma";

/** Ranges always come back in opening order, which is also display order. */
const withRanges = {
  ranges: { orderBy: { openTime: "asc" } },
} as const;

export function findAllBusinessHours() {
  return prisma.businessHours.findMany({
    orderBy: { dayOfWeek: "asc" },
    include: withRanges,
  });
}

export function findBusinessHoursByDay(dayOfWeek: number) {
  return prisma.businessHours.findUnique({
    where: { dayOfWeek },
    include: withRanges,
  });
}

export interface BusinessHoursDayInput {
  dayOfWeek: number;
  isOpen: boolean;
  ranges: Array<{ openTime: string; closeTime: string }>;
}

/**
 * Replaces the whole weekly schedule in one transaction.
 *
 * Each day's ranges are deleted and recreated rather than diffed. The client
 * always sends the complete set for every day, so a diff would buy nothing and
 * would leave rows behind the moment a match went wrong — and an orphaned
 * range silently reopens the shop at a time nobody configured.
 *
 * The upsert on the day row matters for the same reason it did before: a
 * missing weekday would abort the transaction with "record not found" instead
 * of simply being created.
 */
export function bulkUpdateBusinessHours(days: BusinessHoursDayInput[]) {
  return prisma.$transaction(async (tx) => {
    for (const day of days) {
      await tx.businessHours.upsert({
        where: { dayOfWeek: day.dayOfWeek },
        update: { isOpen: day.isOpen },
        create: { dayOfWeek: day.dayOfWeek, isOpen: day.isOpen },
      });

      await tx.businessHoursRange.deleteMany({
        where: { dayOfWeek: day.dayOfWeek },
      });

      if (day.ranges.length > 0) {
        await tx.businessHoursRange.createMany({
          data: day.ranges.map((range) => ({
            dayOfWeek: day.dayOfWeek,
            openTime: range.openTime,
            closeTime: range.closeTime,
          })),
        });
      }
    }

    return tx.businessHours.findMany({
      orderBy: { dayOfWeek: "asc" },
      include: withRanges,
    });
  });
}

// ─── Schedule Exceptions ────────────────────────────────

export function findAllExceptions() {
  return prisma.scheduleException.findMany({
    orderBy: { date: "asc" },
    include: withRanges,
  });
}

export function findExceptionByDate(date: Date) {
  return prisma.scheduleException.findUnique({
    where: { date },
    include: withRanges,
  });
}

export function createException(data: {
  date: Date;
  isOpen: boolean;
  reason?: string;
  ranges: Array<{ openTime: string; closeTime: string }>;
}) {
  return prisma.scheduleException.create({
    data: {
      date: data.date,
      isOpen: data.isOpen,
      reason: data.reason,
      ranges: { create: data.ranges },
    },
    include: withRanges,
  });
}

/**
 * `ranges` is optional and absent means "leave them alone", which is what a
 * PATCH that only changes the reason should do. Passing an empty array is a
 * different instruction — it clears them — and the two must not collapse into
 * one, or editing a note would wipe the schedule.
 */
export function updateException(
  id: string,
  data: {
    date?: Date;
    isOpen?: boolean;
    reason?: string | null;
    ranges?: Array<{ openTime: string; closeTime: string }>;
  }
) {
  return prisma.$transaction(async (tx) => {
    if (data.ranges) {
      await tx.scheduleExceptionRange.deleteMany({ where: { exceptionId: id } });
    }

    return tx.scheduleException.update({
      where: { id },
      data: {
        date: data.date,
        isOpen: data.isOpen,
        reason: data.reason,
        ...(data.ranges ? { ranges: { create: data.ranges } } : {}),
      },
      include: withRanges,
    });
  });
}

export function deleteException(id: string) {
  return prisma.scheduleException.delete({ where: { id } });
}
