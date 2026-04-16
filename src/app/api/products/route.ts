import { NextResponse } from "next/server";
import { createProductSchema } from "@/schemas/product";
import { findAllProducts, createProduct } from "@/lib/db/product";
import { findCategoryById } from "@/lib/db/category";
import { getAuthUser } from "@/lib/auth";
import { toNumber, toISOString } from "@/lib/serialize";
import { ERROR_MESSAGES } from "@/constants/error";
import type { ApiResponse, Product } from "@/types";

function serializeProduct(p: Awaited<ReturnType<typeof findAllProducts>>[number]): Product {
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

export async function GET() {
  const products = await findAllProducts();

  return NextResponse.json<ApiResponse<Product[]>>({
    success: true,
    data: products.map(serializeProduct),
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
  const parsed = createProductSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.INVALID_DATA, details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const category = await findCategoryById(parsed.data.categoryId);
  if (!category) {
    return NextResponse.json<ApiResponse<never>>(
      { success: false, error: ERROR_MESSAGES.CATEGORY_NOT_FOUND },
      { status: 404 }
    );
  }

  const { categoryId, ...rest } = parsed.data;
  const product = await createProduct({
    ...rest,
    category: { connect: { id: categoryId } },
  });

  return NextResponse.json<ApiResponse<Product>>(
    {
      success: true,
      data: {
        id: product.id,
        categoryId: product.categoryId,
        name: product.name,
        description: product.description,
        price: toNumber(product.price),
        discount: product.discount,
        imageUrl: product.imageUrl,
        imagePublicId: product.imagePublicId,
        active: product.active,
        order: product.order,
        createdAt: toISOString(product.createdAt),
        updatedAt: toISOString(product.updatedAt),
      },
    },
    { status: 201 }
  );
}
