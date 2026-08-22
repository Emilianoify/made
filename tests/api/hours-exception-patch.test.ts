import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  updateException: vi.fn(),
  deleteException: vi.fn(),
  findUnique: vi.fn(),
}));

vi.mock("@/lib/api-guard", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/db/hours", () => ({
  updateException: mocks.updateException,
  deleteException: mocks.deleteException,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { scheduleException: { findUnique: mocks.findUnique } },
}));

const { PATCH } = await import("@/app/api/hours/exceptions/[id]/route");

const EXISTING = {
  id: "e1",
  date: new Date("2026-08-24T00:00:00.000Z"),
  isOpen: true,
  reason: "Horario especial",
  createdAt: new Date("2026-08-01T00:00:00.000Z"),
  ranges: [{ id: "r1", openTime: "18:00", closeTime: "21:00" }],
};

const patch = (body: unknown) =>
  PATCH(
    new Request("http://localhost/api/hours/exceptions/e1", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "e1" }) }
  );

beforeEach(() => {
  mocks.requireAdmin.mockResolvedValue({ ok: true, user: { id: "u1" } });
  mocks.findUnique.mockResolvedValue(EXISTING);
  mocks.updateException.mockResolvedValue(EXISTING);
});

describe("PATCH /api/hours/exceptions/[id] — absent ranges must not clear them", () => {
  it("forwards NO ranges when the request only changes the reason", async () => {
    const response = await patch({ reason: "Otro motivo" });

    expect(response.status).toBe(200);
    // Regression: a `.default([])` surviving `.partial()` sent `ranges: []`
    // here, which `updateException` reads as "clear them" — editing a note
    // erased the exception's whole schedule.
    expect(mocks.updateException).toHaveBeenCalledWith("e1", {
      isOpen: undefined,
      reason: "Otro motivo",
    });
    expect(mocks.updateException.mock.calls[0][1]).not.toHaveProperty("ranges");
  });

  it("forwards NO ranges when the request only flips isOpen", async () => {
    await patch({ isOpen: true });

    expect(mocks.updateException.mock.calls[0][1]).not.toHaveProperty("ranges");
  });

  it("forwards NO ranges when the request only changes the date", async () => {
    await patch({ date: "2026-08-25" });

    const [, data] = mocks.updateException.mock.calls[0];
    expect(data).not.toHaveProperty("ranges");
    expect(data.date).toEqual(new Date("2026-08-25T00:00:00.000Z"));
  });

  it("forwards an EMPTY array when the request explicitly sends one", async () => {
    // The other half of the contract: explicitly clearing must still work.
    await patch({ isOpen: true, ranges: [] });

    expect(mocks.updateException).toHaveBeenCalledWith(
      "e1",
      expect.objectContaining({ ranges: [] })
    );
  });

  it("forwards the new windows when the request replaces them", async () => {
    await patch({ ranges: [{ openTime: "20:00", closeTime: "02:00" }] });

    expect(mocks.updateException).toHaveBeenCalledWith(
      "e1",
      expect.objectContaining({
        ranges: [{ openTime: "20:00", closeTime: "02:00" }],
      })
    );
  });
});

describe("PATCH /api/hours/exceptions/[id] — guards", () => {
  it("returns the guard's response when the caller is not an admin", async () => {
    const unauthorized = Response.json({ success: false }, { status: 401 });
    mocks.requireAdmin.mockResolvedValue({ ok: false, response: unauthorized });

    const response = await patch({ reason: "x" });

    expect(response.status).toBe(401);
    expect(mocks.updateException).not.toHaveBeenCalled();
  });

  it("404s on an exception that does not exist", async () => {
    mocks.findUnique.mockResolvedValue(null);

    const response = await patch({ reason: "x" });

    expect(response.status).toBe(404);
    expect(mocks.updateException).not.toHaveBeenCalled();
  });

  it("400s and writes nothing when closing a date while sending windows", async () => {
    const response = await patch({
      isOpen: false,
      ranges: [{ openTime: "20:00", closeTime: "22:00" }],
    });

    expect(response.status).toBe(400);
    expect(mocks.updateException).not.toHaveBeenCalled();
  });
});
