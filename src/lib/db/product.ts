import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export function findAllProducts() {
  return prisma.product.findMany({
    include: { category: true },
    orderBy: { order: "asc" },
  });
}

export function findProductById(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: { category: true },
  });
}

export function findProductsByIds(ids: string[]) {
  return prisma.product.findMany({ where: { id: { in: ids } } });
}

export function findProductsByCategory(categoryId: string) {
  return prisma.product.findMany({
    where: { categoryId, active: true },
    orderBy: { order: "asc" },
  });
}

export function createProduct(data: Prisma.ProductCreateInput) {
  return prisma.product.create({ data });
}

export function updateProduct(id: string, data: Prisma.ProductUpdateInput) {
  return prisma.product.update({ where: { id }, data });
}

export function deleteProduct(id: string) {
  return prisma.product.delete({ where: { id } });
}
