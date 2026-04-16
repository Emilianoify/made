import { NextResponse } from "next/server";
import { createScheduleExceptionSchema } from "@/schemas/hours";
import { findAllExceptions, createException } from "@/lib/db/hours";
import { getAuthUser } from "@/lib/auth";
import { toISOString, toDateString } from "@/lib/serialize";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, ScheduleException } from "@/types";

function serializeException(
  e: Awaited<ReturnType<typeof findAllExceptions>>[number]
): ScheduleException {
  return {
    id: e.id,
    date: toDateString(e.date),
    isOpen: e.isOpen,
    openTime: e.openTime,
    closeTime: e.closeTime,
    reason: e.reason,
    createdAt: toISOString(e.createdAt),
  };
}

export async function GET() {
  const exceptions = await findAllExceptions();

  return NextResponse.json<ApiResponse<ScheduleException[]>>({
    success: true,
    data: exceptions.map(serializeException),
  });
}

export async function POST(request: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.UNAUTHORIZED },
      { status: 401 }
    );
  }

  const body = await request.json();
  const parsed = createScheduleExceptionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const dateObj = new Date(parsed.data.date + "T00:00:00.000Z");

  const exception = await createException({
    date: dateObj,
    isOpen: parsed.data.isOpen,
    openTime: parsed.data.openTime,
    closeTime: parsed.data.closeTime,
    reason: parsed.data.reason,
  });

  return NextResponse.json<ApiResponse<ScheduleException>>(
    {
      success: true,
      data: {
        id: exception.id,
        date: toDateString(exception.date),
        isOpen: exception.isOpen,
        openTime: exception.openTime,
        closeTime: exception.closeTime,
        reason: exception.reason,
        createdAt: toISOString(exception.createdAt),
      },
    },
    { status: 201 }
  );
}
