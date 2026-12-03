import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { Decimal } from "@prisma/client/runtime/client";

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  countPendingOrders: vi.fn(),
  countOrdersCreatedBetween: vi.fn(),
  sumAcceptedOrderTotals: vi.fn(),
  findRecentPendingOrders: vi.fn(),
}));

vi.mock("@/lib/api-guard", () => ({ requireStaff: mocks.requireStaff }));
vi.mock("@/lib/db/order", () => ({
  countPendingOrders: mocks.countPendingOrders,
  countOrdersCreatedBetween: mocks.countOrdersCreatedBetween,
  sumAcceptedOrderTotals: mocks.sumAcceptedOrderTotals,
  findRecentPendingOrders: mocks.findRecentPendingOrders,
}));

const { GET } = await import("@/app/api/dashboard/summary/route");

const THIS_MONTH = { from: new Date("2026-12-01T03:00:00.000Z"), to: new Date("2027-01-01T03:00:00.000Z") };
const LAST_MONTH = { from: new Date("2026-11-01T03:00:00.000Z"), to: new Date("2026-12-01T03:00:00.000Z") };
const TODAY = { from: new Date("2026-12-03T03:00:00.000Z"), to: new Date("2026-12-04T03:00:00.000Z") };

const PENDING = [
  {
    id: "o2",
    orderNumber: 42,
    customerName: "Ana",
    total: new Decimal("2400.00"),
    createdAt: new Date("2026-12-03T14:00:00.000Z"),
  },
  {
    id: "o1",
    orderNumber: 41,
    customerName: null,
    total: new Decimal("1250.50"),
    createdAt: new Date("2026-12-03T13:00:00.000Z"),
  },
];

const asRole = (role: "ADMIN" | "EMPLEADO") =>
  mocks.requireStaff.mockResolvedValue({ ok: true, user: { id: "u1", email: "x@y.z", role } });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-03T15:00:00.000Z"));

  asRole("ADMIN");
  mocks.countPendingOrders.mockResolvedValue(2);
  mocks.countOrdersCreatedBetween.mockImplementation(async (_range, status?: string) =>
    status === "ACCEPTED" ? 3 : 7
  );
  mocks.sumAcceptedOrderTotals.mockImplementation(async (range: { from: Date }) =>
    range.from.getTime() === THIS_MONTH.from.getTime() ? new Decimal("15000.00") : new Decimal("12000.00")
  );
  mocks.findRecentPendingOrders.mockResolvedValue(PENDING);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/dashboard/summary", () => {
  it("gives the owner sales for this and last Argentine month, as numbers", async () => {
    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: {
        salesThisMonth: 15000,
        salesLastMonth: 12000,
        salesChangePct: 25,
        pendingOrders: 2,
        ordersToday: 7,
        acceptedToday: 3,
        recentPending: [
          { id: "o2", orderNumber: 42, customerName: "Ana", total: 2400, createdAt: "2026-12-03T14:00:00.000Z" },
          { id: "o1", orderNumber: 41, customerName: null, total: 1250.5, createdAt: "2026-12-03T13:00:00.000Z" },
        ],
      },
    });

    expect(mocks.sumAcceptedOrderTotals).toHaveBeenCalledWith(THIS_MONTH);
    expect(mocks.sumAcceptedOrderTotals).toHaveBeenCalledWith(LAST_MONTH);
    expect(mocks.countOrdersCreatedBetween).toHaveBeenCalledWith(TODAY);
    expect(mocks.countOrdersCreatedBetween).toHaveBeenCalledWith(TODAY, "ACCEPTED");
    expect(mocks.findRecentPendingOrders).toHaveBeenCalledWith(5);
  });

  it("reports no percentage change when last month sold nothing", async () => {
    mocks.sumAcceptedOrderTotals.mockImplementation(async (range: { from: Date }) =>
      range.from.getTime() === THIS_MONTH.from.getTime() ? new Decimal("500.00") : null
    );

    const body = await (await GET()).json();

    expect(body.data.salesThisMonth).toBe(500);
    expect(body.data.salesLastMonth).toBe(0);
    expect(body.data.salesChangePct).toBeNull();
  });

  it("reports a drop as a negative percentage", async () => {
    mocks.sumAcceptedOrderTotals.mockImplementation(async (range: { from: Date }) =>
      range.from.getTime() === THIS_MONTH.from.getTime() ? new Decimal("750.00") : new Decimal("1000.00")
    );

    const body = await (await GET()).json();

    expect(body.data.salesChangePct).toBe(-25);
  });

  it("gives an EMPLEADO order counts only, with no money anywhere", async () => {
    asRole("EMPLEADO");

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(Object.keys(body.data).sort()).toEqual([
      "acceptedToday",
      "ordersToday",
      "pendingOrders",
      "recentPending",
    ]);
    expect(body.data).toEqual({
      pendingOrders: 2,
      ordersToday: 7,
      acceptedToday: 3,
      recentPending: [
        { id: "o2", orderNumber: 42, customerName: "Ana", createdAt: "2026-12-03T14:00:00.000Z" },
        { id: "o1", orderNumber: 41, customerName: null, createdAt: "2026-12-03T13:00:00.000Z" },
      ],
    });
    for (const order of body.data.recentPending) {
      expect(order).not.toHaveProperty("total");
    }
    expect(mocks.sumAcceptedOrderTotals).not.toHaveBeenCalled();
  });

  it.each([
    [401, "No autorizado"],
    [403, "No tenés permiso para hacer esto"],
  ])("returns the guard's %i untouched and reads nothing", async (status, error) => {
    mocks.requireStaff.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ success: false, error }, { status }),
    });

    const res = await GET();

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ success: false, error });
    expect(mocks.countPendingOrders).not.toHaveBeenCalled();
    expect(mocks.countOrdersCreatedBetween).not.toHaveBeenCalled();
    expect(mocks.sumAcceptedOrderTotals).not.toHaveBeenCalled();
    expect(mocks.findRecentPendingOrders).not.toHaveBeenCalled();
  });
});
