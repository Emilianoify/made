import MenuClient from "@/components/menu/menu-client";
import { findActiveCategoriesWithProducts } from "@/lib/db/category";
import { getStoreStatus } from "@/lib/schedule";
import { toNumber, toISOString } from "@/lib/serialize";
import type { CategoryWithProducts } from "@/types/category";
import type { Product } from "@/types/product";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const [rawCategories, storeStatus] = await Promise.all([
    findActiveCategoriesWithProducts(),
    getStoreStatus(),
  ]);

  const categories: CategoryWithProducts[] = rawCategories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    order: c.order,
    active: c.active,
    createdAt: toISOString(c.createdAt),
    products: c.products.map(
      (p): Product => ({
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
      })
    ),
  }));

  return <MenuClient categories={categories} storeStatus={storeStatus} />;
}
