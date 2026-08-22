import { NextResponse } from "next/server";
import { updateScheduleExceptionSchema } from "@/schemas/hours";
import { updateException, deleteException } from "@/lib/db/hours";
import { requireAdmin } from "@/lib/api-guard";
import { toISOString, toDateString, toTimeRange } from "@/lib/serialize";
import { prisma } from "@/lib/prisma";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, ScheduleException } from "@/types";

type RouteParams = { params: Promise<{ id: string }> };

function serializeException(
  e: Awaited<ReturnType<typeof updateException>>
): ScheduleException {
  return {
    id: e.id,
    date: toDateString(e.date),
    isOpen: e.isOpen,
    reason: e.reason,
    createdAt: toISOString(e.createdAt),
    ranges: e.ranges.map(toTimeRange),
  };
}

export async function PATCH(request: Request, { params }: RouteParams) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const existing = await prisma.scheduleException.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.EXCEPTION_NOT_FOUND },
      { status: 404 }
    );
  }

  const body = await request.json();
  const parsed = updateScheduleExceptionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  // `ranges` is forwarded only when the request actually carried it. Absent
  // means "leave the windows alone"; an empty array means "clear them". The
  // two must not be flattened into one, or renaming a reason would erase the
  // schedule attached to it.
  const updateData: Parameters<typeof updateException>[1] = {
    isOpen: parsed.data.isOpen,
    reason: parsed.data.reason,
  };

  if (parsed.data.ranges !== undefined) {
    updateData.ranges = parsed.data.ranges;
  }

  if (parsed.data.date) {
    updateData.date = new Date(parsed.data.date + "T00:00:00.000Z");
  }

  const updated = await updateException(id, updateData);

  return NextResponse.json<ApiResponse<ScheduleException>>({
    success: true,
    data: serializeException(updated),
  });
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const existing = await prisma.scheduleException.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.EXCEPTION_NOT_FOUND },
      { status: 404 }
    );
  }

  await deleteException(id);

  return NextResponse.json<ApiResponse<null>>({
    success: true,
    data: null,
  });
}
