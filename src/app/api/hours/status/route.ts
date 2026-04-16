import { NextResponse } from "next/server";
import { getStoreStatus } from "@/lib/schedule";
import type { ApiResponse, StoreStatus } from "@/types";

export async function GET() {
  const status = await getStoreStatus();

  return NextResponse.json<ApiResponse<StoreStatus>>({
    success: true,
    data: status,
  });
}
