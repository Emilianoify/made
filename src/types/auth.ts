import type { Role } from "@/generated/prisma/client";

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: Role;
}

export interface RefreshTokenPayload {
  sub: string;
}

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}
