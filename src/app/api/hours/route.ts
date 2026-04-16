import { NextResponse } from "next/server";
import { bulkUpdateBusinessHoursSchema } from "@/schemas/hours";
import {
  findAllBusinessHours,
  bulkUpdateBusinessHours,
} from "@/lib/db/hours";
import { getAuthUser } from "@/lib/auth";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, BusinessHours } from "@/types";

function serializeHours(h: Awaited<ReturnType<typeof findAllBusinessHours>>[number]): BusinessHours {
  return {
    id: h.id,
    dayOfWeek: h.dayOfWeek,
    openTime: h.openTime,
    closeTime: h.closeTime,
    isOpen: h.isOpen,
  };
}

export async function GET() {
  const hours = await findAllBusinessHours();

  return NextResponse.json<ApiResponse<BusinessHours[]>>({
    success: true,
    data: hours.map(serializeHours),
  });
}

export async function PUT(request: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.UNAUTHORIZED },
      { status: 401 }
    );
  }

  const body = await request.json();
  const parsed = bulkUpdateBusinessHoursSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const updated = await bulkUpdateBusinessHours(parsed.data.hours);

  return NextResponse.json<ApiResponse<BusinessHours[]>>({
    success: true,
    data: updated.map(serializeHours),
  });
}
