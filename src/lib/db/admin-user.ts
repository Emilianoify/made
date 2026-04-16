import { prisma } from "@/lib/prisma";

export function findAdminByEmail(email: string) {
  return prisma.adminUser.findUnique({ where: { email } });
}

export function findAdminById(id: string) {
  return prisma.adminUser.findUnique({ where: { id } });
}

export function updateRefreshToken(id: string, refreshToken: string | null) {
  return prisma.adminUser.update({
    where: { id },
    data: { refreshToken },
  });
}

export function updatePasswordHash(id: string, passwordHash: string) {
  return prisma.adminUser.update({
    where: { id },
    data: { passwordHash },
  });
}
