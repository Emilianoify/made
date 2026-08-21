import { prisma } from "@/lib/prisma";

export function findAllBusinessHours() {
  return prisma.businessHours.findMany({
    orderBy: { dayOfWeek: "asc" },
  });
}

export function findBusinessHoursByDay(dayOfWeek: number) {
  return prisma.businessHours.findUnique({ where: { dayOfWeek } });
}

export function updateBusinessHours(
  dayOfWeek: number,
  data: { openTime: string; closeTime: string; isOpen: boolean }
) {
  return prisma.businessHours.update({
    where: { dayOfWeek },
    data,
  });
}

export function bulkUpdateBusinessHours(
  hours: Array<{
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    isOpen: boolean;
  }>
) {
  // Upsert rather than update: a missing day would otherwise abort the whole
  // transaction with a "record not found" error instead of just creating it.
  return prisma.$transaction(
    hours.map((h) =>
      prisma.businessHours.upsert({
        where: { dayOfWeek: h.dayOfWeek },
        update: {
          openTime: h.openTime,
          closeTime: h.closeTime,
          isOpen: h.isOpen,
        },
        create: {
          dayOfWeek: h.dayOfWeek,
          openTime: h.openTime,
          closeTime: h.closeTime,
          isOpen: h.isOpen,
        },
      })
    )
  );
}

// ─── Schedule Exceptions ────────────────────────────────

export function findAllExceptions() {
  return prisma.scheduleException.findMany({
    orderBy: { date: "asc" },
  });
}

export function findExceptionByDate(date: Date) {
  return prisma.scheduleException.findUnique({ where: { date } });
}

export function createException(data: {
  date: Date;
  isOpen: boolean;
  openTime?: string;
  closeTime?: string;
  reason?: string;
}) {
  return prisma.scheduleException.create({ data });
}

export function updateException(
  id: string,
  data: {
    date?: Date;
    isOpen?: boolean;
    openTime?: string | null;
    closeTime?: string | null;
    reason?: string | null;
  }
) {
  return prisma.scheduleException.update({ where: { id }, data });
}

export function deleteException(id: string) {
  return prisma.scheduleException.delete({ where: { id } });
}
