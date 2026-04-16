import { NextResponse } from "next/server";
import { updateScheduleExceptionSchema } from "@/schemas/hours";
import { updateException, deleteException } from "@/lib/db/hours";
import { getAuthUser } from "@/lib/auth";
import { toISOString, toDateString } from "@/lib/serialize";
import { prisma } from "@/lib/prisma";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, ScheduleException } from "@/types";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.UNAUTHORIZED },
      { status: 401 }
    );
  }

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

  const updateData: Parameters<typeof updateException>[1] = {
    isOpen: parsed.data.isOpen,
    openTime: parsed.data.openTime,
    closeTime: parsed.data.closeTime,
    reason: parsed.data.reason,
  };

  if (parsed.data.date) {
    updateData.date = new Date(parsed.data.date + "T00:00:00.000Z");
  }

  const updated = await updateException(id, updateData);

  return NextResponse.json<ApiResponse<ScheduleException>>({
    success: true,
    data: {
      id: updated.id,
      date: toDateString(updated.date),
      isOpen: updated.isOpen,
      openTime: updated.openTime,
      closeTime: updated.closeTime,
      reason: updated.reason,
      createdAt: toISOString(updated.createdAt),
    },
  });
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.UNAUTHORIZED },
      { status: 401 }
    );
  }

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
