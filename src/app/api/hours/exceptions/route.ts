import { NextResponse } from "next/server";
import { createScheduleExceptionSchema } from "@/schemas/hours";
import { findAllExceptions, createException } from "@/lib/db/hours";
import { requireAdmin } from "@/lib/api-guard";
import { toISOString, toDateString, toTimeRange } from "@/lib/serialize";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, ScheduleException } from "@/types";

function serializeException(
  e: Awaited<ReturnType<typeof findAllExceptions>>[number]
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

export async function GET() {
  const exceptions = await findAllExceptions();

  return NextResponse.json<ApiResponse<ScheduleException[]>>({
    success: true,
    data: exceptions.map(serializeException),
  });
}

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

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
    reason: parsed.data.reason,
    ranges: parsed.data.ranges,
  });

  return NextResponse.json<ApiResponse<ScheduleException>>(
    { success: true, data: serializeException(exception) },
    { status: 201 }
  );
}
