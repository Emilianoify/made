import type { Role } from "@/generated/prisma/client";

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: Role;
  tokenVersion: number;
}

export interface RefreshTokenPayload {
  sub: string;
  tokenVersion: number;
}

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}
