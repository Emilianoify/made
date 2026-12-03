import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { Decimal } from "@prisma/client/runtime/client";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  getOrderStats: vi.fn(),
}));

vi.mock("@/lib/api-guard", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/db/order", () => ({ getOrderStats: mocks.getOrderStats }));

const { GET } = await import("@/app/api/orders/stats/route");

const group = (status: string, count: number, total: string | null) => ({
  status,
  _count: { id: count },
  _sum: { total: total === null ? null : new Decimal(total) },
});

beforeEach(() => {
  mocks.requireAdmin.mockResolvedValue({ ok: true, user: { id: "u1", role: "ADMIN" } });
  mocks.getOrderStats.mockResolvedValue([
    group("PENDING", 2, "1000.00"),
    group("ACCEPTED", 3, "4500.50"),
    group("REJECTED", 1, "800.00"),
  ]);
});

describe("GET /api/orders/stats", () => {
  it("counts only accepted orders as revenue and keeps the per-status groups", async () => {
    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: {
        groups: [
          { status: "PENDING", count: 2, total: 1000 },
          { status: "ACCEPTED", count: 3, total: 4500.5 },
          { status: "REJECTED", count: 1, total: 800 },
        ],
        totalOrders: 6,
        totalRevenue: 4500.5,
      },
    });
  });

  it("reports zero revenue when nothing was accepted", async () => {
    mocks.getOrderStats.mockResolvedValue([group("REJECTED", 4, "900.00")]);

    const body = await (await GET()).json();

    expect(body.data.totalRevenue).toBe(0);
    expect(body.data.totalOrders).toBe(4);
  });

  it("returns the guard's response without reading stats", async () => {
    const forbidden = NextResponse.json({ success: false, error: "No tenés permiso" }, { status: 403 });
    mocks.requireAdmin.mockResolvedValue({ ok: false, response: forbidden });

    const res = await GET();

    expect(res.status).toBe(403);
    expect(mocks.getOrderStats).not.toHaveBeenCalled();
  });
});
