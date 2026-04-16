import { NextResponse } from "next/server";
import { createCategorySchema } from "@/schemas/category";
import {
  findAllCategories,
  findCategoryBySlug,
  createCategory,
} from "@/lib/db/category";
import { getAuthUser } from "@/lib/auth";
import { toISOString } from "@/lib/serialize";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, Category } from "@/types";

function serializeCategory(c: Awaited<ReturnType<typeof findAllCategories>>[number]): Category {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    order: c.order,
    active: c.active,
    createdAt: toISOString(c.createdAt),
  };
}

export async function GET() {
  const categories = await findAllCategories();

  return NextResponse.json<ApiResponse<Category[]>>({
    success: true,
    data: categories.map(serializeCategory),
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
  const parsed = createCategorySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await findCategoryBySlug(parsed.data.slug);
  if (existing) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.CATEGORY_SLUG_TAKEN },
      { status: 409 }
    );
  }

  const category = await createCategory(parsed.data);

  return NextResponse.json<ApiResponse<Category>>(
    { success: true, data: serializeCategory(category) },
    { status: 201 }
  );
}
