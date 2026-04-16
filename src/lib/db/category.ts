import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export function findAllCategories() {
  return prisma.category.findMany({
    orderBy: { order: "asc" },
  });
}

export function findActiveCategories() {
  return prisma.category.findMany({
    where: { active: true },
    orderBy: { order: "asc" },
  });
}

export function findActiveCategoriesWithProducts() {
  return prisma.category.findMany({
    where: { active: true },
    include: {
      products: {
        where: { active: true },
        orderBy: { order: "asc" },
      },
    },
    orderBy: { order: "asc" },
  });
}

export function findCategoryById(id: string) {
  return prisma.category.findUnique({ where: { id } });
}

export function findCategoryBySlug(slug: string) {
  return prisma.category.findUnique({ where: { slug } });
}

export function createCategory(data: Prisma.CategoryCreateInput) {
  return prisma.category.create({ data });
}

export function updateCategory(id: string, data: Prisma.CategoryUpdateInput) {
  return prisma.category.update({ where: { id }, data });
}

export function deleteCategory(id: string) {
  return prisma.category.delete({ where: { id } });
}
