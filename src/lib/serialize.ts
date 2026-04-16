import type { Decimal } from "@prisma/client/runtime/client";

export function toNumber(value: Decimal): number {
  return Number(value);
}

export function toISOString(value: Date): string {
  return value.toISOString();
}

export function toDateString(value: Date): string {
  return value.toISOString().split("T")[0];
}
