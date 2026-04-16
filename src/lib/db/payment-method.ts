import { prisma } from "@/lib/prisma";

export function findAllPaymentMethods() {
  return prisma.paymentMethod.findMany({
    orderBy: { createdAt: "asc" },
  });
}

export function findActivePaymentMethods() {
  return prisma.paymentMethod.findMany({
    where: { active: true },
    orderBy: { createdAt: "asc" },
  });
}

export function findPaymentMethodById(id: string) {
  return prisma.paymentMethod.findUnique({ where: { id } });
}

export function createPaymentMethod(data: { name: string; active?: boolean }) {
  return prisma.paymentMethod.create({ data });
}

export function updatePaymentMethod(
  id: string,
  data: { name?: string; active?: boolean }
) {
  return prisma.paymentMethod.update({ where: { id }, data });
}

export function deletePaymentMethod(id: string) {
  return prisma.paymentMethod.delete({ where: { id } });
}
