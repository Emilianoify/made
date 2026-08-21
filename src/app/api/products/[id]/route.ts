import { NextResponse } from "next/server";
import { updateProductSchema } from "@/schemas/product";
import {
  findProductById,
  updateProduct,
  deleteProduct,
} from "@/lib/db/product";
import { findCategoryById } from "@/lib/db/category";
import { deleteImage } from "@/lib/storage";
import { requireAdmin } from "@/lib/api-guard";
import { toNumber, toISOString } from "@/lib/serialize";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, Product } from "@/types";

type RouteParams = { params: Promise<{ id: string }> };

function serializeProduct(p: NonNullable<Awaited<ReturnType<typeof findProductById>>>): Product {
  return {
    id: p.id,
    categoryId: p.categoryId,
    name: p.name,
    description: p.description,
    price: toNumber(p.price),
    discount: p.discount,
    imageUrl: p.imageUrl,
    imagePublicId: p.imagePublicId,
    active: p.active,
    order: p.order,
    createdAt: toISOString(p.createdAt),
    updatedAt: toISOString(p.updatedAt),
  };
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  const product = await findProductById(id);

  if (!product) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.PRODUCT_NOT_FOUND },
      { status: 404 }
    );
  }

  return NextResponse.json<ApiResponse<Product>>({
    success: true,
    data: serializeProduct(product),
  });
}

export async function PATCH(request: Request, { params }: RouteParams) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const existing = await findProductById(id);
  if (!existing) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.PRODUCT_NOT_FOUND },
      { status: 404 }
    );
  }

  const body = await request.json();
  const parsed = updateProductSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (parsed.data.categoryId) {
    const category = await findCategoryById(parsed.data.categoryId);
    if (!category) {
      return NextResponse.json<ApiResponse<never>>(
        { success: false, error: ERROR_MESSAGES.CATEGORY_NOT_FOUND },
        { status: 404 }
      );
    }
  }

  const { categoryId, ...rest } = parsed.data;
  const updateData = categoryId
    ? { ...rest, category: { connect: { id: categoryId } } }
    : rest;

  // An image the record no longer points at is unreachable, so drop the file
  // too. Only when the field was actually sent and actually changed: an absent
  // key means "leave the image alone".
  const superseded =
    "imagePublicId" in parsed.data &&
    existing.imagePublicId &&
    existing.imagePublicId !== parsed.data.imagePublicId
      ? existing.imagePublicId
      : null;

  const updated = await updateProduct(id, updateData);

  if (superseded) {
    await deleteImage(superseded);
  }

  return NextResponse.json<ApiResponse<Product>>({
    success: true,
    data: {
      id: updated.id,
      categoryId: updated.categoryId,
      name: updated.name,
      description: updated.description,
      price: toNumber(updated.price),
      discount: updated.discount,
      imageUrl: updated.imageUrl,
      imagePublicId: updated.imagePublicId,
      active: updated.active,
      order: updated.order,
      createdAt: toISOString(updated.createdAt),
      updatedAt: toISOString(updated.updatedAt),
    },
  });
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const existing = await findProductById(id);
  if (!existing) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.PRODUCT_NOT_FOUND },
      { status: 404 }
    );
  }

  await deleteProduct(id);

  // Nothing can reference the image once the product is gone.
  if (existing.imagePublicId) {
    await deleteImage(existing.imagePublicId);
  }

  return NextResponse.json<ApiResponse<null>>({
    success: true,
    data: null,
  });
}
