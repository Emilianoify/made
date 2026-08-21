import { prisma } from "@/lib/prisma";

export function findAdminByEmail(email: string) {
  return prisma.adminUser.findUnique({ where: { email } });
}

export function findAdminById(id: string) {
  return prisma.adminUser.findUnique({ where: { id } });
}

// Sets the new password hash and increments tokenVersion in one write,
// so every access/refresh token issued before the password change becomes
// invalid on its next verification.
export function updatePasswordAndIncrementTokenVersion(
  id: string,
  passwordHash: string
) {
  return prisma.adminUser.update({
    where: { id },
    data: { passwordHash, tokenVersion: { increment: 1 } },
  });
}

// Unconditionally revokes all outstanding tokens for the user (used on
// logout).
export function incrementTokenVersion(id: string) {
  return prisma.adminUser.update({
    where: { id },
    data: { tokenVersion: { increment: 1 } },
  });
}

// Compare-and-swap rotation: only advances tokenVersion if it still matches
// `expectedVersion` (the version encoded in the refresh token being
// redeemed). Returns the new version on success, or null if another request
// already rotated it (race) — the caller must treat null as reuse/expired.
export async function rotateTokenVersion(
  id: string,
  expectedVersion: number
): Promise<number | null> {
  const result = await prisma.adminUser.updateMany({
    where: { id, tokenVersion: expectedVersion },
    data: { tokenVersion: { increment: 1 } },
  });
  return result.count === 1 ? expectedVersion + 1 : null;
}

// Called when a refresh token is redeemed with a stale tokenVersion (token
// reuse / replay). Bumps the version again so any other token derived from
// the same stale chain is also invalidated.
export function revokeIfTokenVersionChanged(
  id: string,
  expectedVersion: number
) {
  return prisma.adminUser.updateMany({
    where: { id, tokenVersion: { not: expectedVersion } },
    data: { tokenVersion: { increment: 1 } },
  });
}
