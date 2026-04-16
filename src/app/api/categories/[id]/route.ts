import { NextResponse } from "next/server";
import { updateCategorySchema } from "@/schemas/category";
import {
  findCategoryById,
  findCategoryBySlug,
  updateCategory,
  deleteCategory,
} from "@/lib/db/category";
import { getAuthUser } from "@/lib/auth";
import { toISOString } from "@/lib/serialize";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, Category } from "@/types";

type RouteParams = { params: Promise<{ id: string }> };

function serializeCategory(c: NonNullable<Awaited<ReturnType<typeof findCategoryById>>>): Category {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    order: c.order,
    active: c.active,
    createdAt: toISOString(c.createdAt),
  };
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  const category = await findCategoryById(id);

  if (!category) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.CATEGORY_NOT_FOUND },
      { status: 404 }
    );
  }

  return NextResponse.json<ApiResponse<Category>>({
    success: true,
    data: serializeCategory(category),
  });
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
  const existing = await findCategoryById(id);
  if (!existing) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.CATEGORY_NOT_FOUND },
      { status: 404 }
    );
  }

  const body = await request.json();
  const parsed = updateCategorySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (parsed.data.slug && parsed.data.slug !== existing.slug) {
    const slugTaken = await findCategoryBySlug(parsed.data.slug);
    if (slugTaken) {
      return NextResponse.json<ApiResponse<never>>(
        { success: false, error: ERROR_MESSAGES.CATEGORY_SLUG_TAKEN },
        { status: 409 }
      );
    }
  }

  const updated = await updateCategory(id, parsed.data);

  return NextResponse.json<ApiResponse<Category>>({
    success: true,
    data: serializeCategory(updated),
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
  const existing = await findCategoryById(id);
  if (!existing) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.CATEGORY_NOT_FOUND },
      { status: 404 }
    );
  }

  await deleteCategory(id);

  return NextResponse.json<ApiResponse<null>>({
    success: true,
    data: null,
  });
}
