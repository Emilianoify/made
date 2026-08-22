import { beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_MESSAGES } from "@/constants/error";

const mocks = vi.hoisted(() => ({
  enforceAddressRateLimit: vi.fn(),
  getStoreStatus: vi.fn(),
  findProductsByIds: vi.fn(),
  createOrder: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  enforceAddressRateLimit: mocks.enforceAddressRateLimit,
}));
vi.mock("@/lib/schedule", () => ({ getStoreStatus: mocks.getStoreStatus }));
vi.mock("@/lib/db/product", () => ({ findProductsByIds: mocks.findProductsByIds }));
vi.mock("@/lib/db/order", () => ({
  createOrder: mocks.createOrder,
  findAllOrders: vi.fn(),
  countOrders: vi.fn(),
}));
vi.mock("@/lib/api-guard", () => ({ requireAdmin: vi.fn() }));

const { POST } = await import("@/app/api/orders/route");

/** Prisma hands prices back as Decimal; the route only ever calls Number() on it. */
const product = (overrides: Record<string, unknown> = {}) => ({
  id: "p1",
  name: "Milanesa napolitana",
  price: 100,
  discount: 0,
  active: true,
  ...overrides,
});

const cartItem = (overrides: Record<string, unknown> = {}) => ({
  productId: "p1",
  name: "Milanesa napolitana",
  price: 100,
  discount: 0,
  finalPrice: 100,
  qty: 1,
  ...overrides,
});

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  );

const validBody = (overrides: Record<string, unknown> = {}) => ({
  items: [cartItem()],
  subtotal: 100,
  discount: 0,
  total: 100,
  customerName: "Ana",
  ...overrides,
});

beforeEach(() => {
  mocks.enforceAddressRateLimit.mockResolvedValue(null);
  mocks.getStoreStatus.mockResolvedValue({ isOpen: true });
  mocks.findProductsByIds.mockResolvedValue([product()]);
  mocks.createOrder.mockImplementation(async (data: Record<string, unknown>) => ({
    id: "o1",
    orderNumber: 1,
    status: "PENDING",
    createdAt: new Date("2026-08-24T15:00:00.000Z"),
    updatedAt: new Date("2026-08-24T15:00:00.000Z"),
    ...data,
  }));
});

describe("POST /api/orders — gates before any database work", () => {
  it("returns the rate limiter's own response and touches nothing else", async () => {
    const limited = Response.json({ success: false }, { status: 429 });
    mocks.enforceAddressRateLimit.mockResolvedValue(limited);

    const response = await post(validBody());

    expect(response.status).toBe(429);
    expect(mocks.getStoreStatus).not.toHaveBeenCalled();
    expect(mocks.findProductsByIds).not.toHaveBeenCalled();
    expect(mocks.createOrder).not.toHaveBeenCalled();
  });

  it("refuses orders while the store is closed, quoting the store's reason", async () => {
    mocks.getStoreStatus.mockResolvedValue({ isOpen: false, reason: "Feriado" });

    const response = await post(validBody());

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      success: false,
      error: "Feriado",
    });
    expect(mocks.createOrder).not.toHaveBeenCalled();
  });

  it("falls back to a generic closed message when the store gives no reason", async () => {
    mocks.getStoreStatus.mockResolvedValue({ isOpen: false });

    const response = await post(validBody());

    await expect(response.json()).resolves.toMatchObject({
      error: ERROR_MESSAGES.STORE_CLOSED,
    });
  });
});

describe("POST /api/orders — payload validation", () => {
  it("rejects an order with no items", async () => {
    const response = await post(validBody({ items: [] }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      error: ERROR_MESSAGES.INVALID_DATA,
    });
  });

  it("rejects a non-positive quantity", async () => {
    const response = await post(validBody({ items: [cartItem({ qty: 0 })] }));

    expect(response.status).toBe(400);
  });

  it("rejects a negative price", async () => {
    const response = await post(validBody({ items: [cartItem({ price: -1 })] }));

    expect(response.status).toBe(400);
  });
});

describe("POST /api/orders — the price is the server's, never the client's", () => {
  it("accepts an order whose numbers match the database", async () => {
    const response = await post(validBody());

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      data: { subtotal: 100, discount: 0, total: 100 },
    });
  });

  it("rejects a tampered unit price without writing anything", async () => {
    const response = await post(
      validBody({
        items: [cartItem({ price: 1, finalPrice: 1 })],
        subtotal: 1,
        discount: 0,
        total: 1,
      })
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: ERROR_MESSAGES.ORDER_PRICE_MISMATCH,
    });
    expect(mocks.createOrder).not.toHaveBeenCalled();
  });

  it("rejects a tampered total even when every item line is honest", async () => {
    const response = await post(validBody({ total: 1 }));

    expect(response.status).toBe(409);
    expect(mocks.createOrder).not.toHaveBeenCalled();
  });

  it("rejects a tampered subtotal", async () => {
    const response = await post(validBody({ subtotal: 1 }));

    expect(response.status).toBe(409);
  });

  it("rejects an invented discount", async () => {
    const response = await post(validBody({ discount: 50, total: 50 }));

    expect(response.status).toBe(409);
  });

  it("rejects a client-claimed item discount the product does not have", async () => {
    const response = await post(
      validBody({ items: [cartItem({ discount: 50, finalPrice: 50 })], subtotal: 100, discount: 50, total: 50 })
    );

    expect(response.status).toBe(409);
  });

  it("rejects a product that does not exist", async () => {
    mocks.findProductsByIds.mockResolvedValue([]);

    const response = await post(validBody());

    expect(response.status).toBe(409);
    expect(mocks.createOrder).not.toHaveBeenCalled();
  });

  it("rejects a product that has been deactivated", async () => {
    mocks.findProductsByIds.mockResolvedValue([product({ active: false })]);

    const response = await post(validBody());

    expect(response.status).toBe(409);
  });

  it("stores the database's product name, not the one the client sent", async () => {
    await post(validBody({ items: [cartItem({ name: "Gratis total" })] }));

    expect(mocks.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [expect.objectContaining({ name: "Milanesa napolitana" })],
      })
    );
  });

  it("tolerates rounding noise below one cent", async () => {
    // A cart that computed 99.999 client-side must not be rejected as tampering.
    const response = await post(
      validBody({
        items: [cartItem({ finalPrice: 99.999 })],
        subtotal: 100,
        total: 99.999,
      })
    );

    expect(response.status).toBe(201);
  });
});

describe("POST /api/orders — recomputed arithmetic", () => {
  it("applies the product's percentage discount", async () => {
    mocks.findProductsByIds.mockResolvedValue([product({ discount: 10 })]);

    const response = await post(
      validBody({
        items: [cartItem({ discount: 10, finalPrice: 90, qty: 2 })],
        subtotal: 200,
        discount: 20,
        total: 180,
      })
    );

    expect(response.status).toBe(201);
    expect(mocks.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({ subtotal: 200, discount: 20, total: 180 })
    );
  });

  it("multiplies by quantity", async () => {
    const response = await post(
      validBody({ items: [cartItem({ qty: 3 })], subtotal: 300, total: 300 })
    );

    expect(response.status).toBe(201);
    expect(mocks.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({ subtotal: 300, total: 300 })
    );
  });

  it("adds up a cart of several different products", async () => {
    mocks.findProductsByIds.mockResolvedValue([
      product(),
      product({ id: "p2", name: "Papas", price: 50, discount: 20 }),
    ]);

    const response = await post(
      validBody({
        items: [
          cartItem({ qty: 2 }),
          cartItem({
            productId: "p2",
            name: "Papas",
            price: 50,
            discount: 20,
            finalPrice: 40,
            qty: 1,
          }),
        ],
        subtotal: 250,
        discount: 10,
        total: 240,
      })
    );

    expect(response.status).toBe(201);
    expect(mocks.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({ subtotal: 250, discount: 10, total: 240 })
    );
  });

  it("looks each product up exactly once even when the cart repeats it", async () => {
    await post(
      validBody({
        items: [cartItem(), cartItem()],
        subtotal: 200,
        total: 200,
      })
    );

    expect(mocks.findProductsByIds).toHaveBeenCalledWith(["p1"]);
  });

  it("carries the customer name through to the stored order", async () => {
    await post(validBody({ customerName: "Ana" }));

    expect(mocks.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({ customerName: "Ana" })
    );
  });
});
