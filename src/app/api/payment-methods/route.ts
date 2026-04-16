import { NextResponse } from "next/server";
import { createPaymentMethodSchema } from "@/schemas/payment-method";
import {
  findAllPaymentMethods,
  createPaymentMethod,
} from "@/lib/db/payment-method";
import { getAuthUser } from "@/lib/auth";
import { toISOString } from "@/lib/serialize";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, PaymentMethod } from "@/types";

function serializePaymentMethod(
  pm: Awaited<ReturnType<typeof findAllPaymentMethods>>[number]
): PaymentMethod {
  return {
    id: pm.id,
    name: pm.name,
    active: pm.active,
    createdAt: toISOString(pm.createdAt),
  };
}

export async function GET() {
  const methods = await findAllPaymentMethods();

  return NextResponse.json<ApiResponse<PaymentMethod[]>>({
    success: true,
    data: methods.map(serializePaymentMethod),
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
  const parsed = createPaymentMethodSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const method = await createPaymentMethod(parsed.data);

  return NextResponse.json<ApiResponse<PaymentMethod>>(
    { success: true, data: serializePaymentMethod(method) },
    { status: 201 }
  );
}
