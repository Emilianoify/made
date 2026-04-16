import { NextResponse } from "next/server";
import { updatePaymentMethodSchema } from "@/schemas/payment-method";
import {
  findPaymentMethodById,
  updatePaymentMethod,
  deletePaymentMethod,
} from "@/lib/db/payment-method";
import { getAuthUser } from "@/lib/auth";
import { toISOString } from "@/lib/serialize";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, PaymentMethod } from "@/types";

type RouteParams = { params: Promise<{ id: string }> };

function serializePaymentMethod(
  pm: NonNullable<Awaited<ReturnType<typeof findPaymentMethodById>>>
): PaymentMethod {
  return {
    id: pm.id,
    name: pm.name,
    active: pm.active,
    createdAt: toISOString(pm.createdAt),
  };
}

export async function PATCH(request: Request, { params }: RouteParams) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.UNAUTHORIZED },
      { status: 401 }
    );
  }

  const { id } = await params;
  const existing = await findPaymentMethodById(id);
  if (!existing) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.PAYMENT_METHOD_NOT_FOUND },
      { status: 404 }
    );
  }

  const body = await request.json();
  const parsed = updatePaymentMethodSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const updated = await updatePaymentMethod(id, parsed.data);

  return NextResponse.json<ApiResponse<PaymentMethod>>({
    success: true,
    data: serializePaymentMethod(updated),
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
  const existing = await findPaymentMethodById(id);
  if (!existing) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.PAYMENT_METHOD_NOT_FOUND },
      { status: 404 }
    );
  }

  await deletePaymentMethod(id);

  return NextResponse.json<ApiResponse<null>>({
    success: true,
    data: null,
  });
}
