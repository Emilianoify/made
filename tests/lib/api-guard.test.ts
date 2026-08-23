import { beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_MESSAGES } from "@/constants/error";
import { RATE_LIMITS } from "@/constants/rate-limit";

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  enforceRateLimit: vi.fn(),
  userOrAddressKey: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: mocks.enforceRateLimit,
  userOrAddressKey: mocks.userOrAddressKey,
}));

const { requireAdmin, requireStaff } = await import("@/lib/api-guard");

const admin = { id: "u1", email: "duena@made.com", role: "ADMIN" as const };
const empleado = { id: "u2", email: "turno@made.com", role: "EMPLEADO" as const };

beforeEach(() => {
  mocks.getAuthUser.mockResolvedValue(admin);
  mocks.enforceRateLimit.mockResolvedValue(null);
  mocks.userOrAddressKey.mockImplementation(async (id: string) => id);
});

describe("requireAdmin", () => {
  it("lets an ADMIN through and hands back the user", async () => {
    const guard = await requireAdmin();

    expect(guard).toEqual({ ok: true, user: admin });
  });

  it("refuses an EMPLEADO with 403", async () => {
    mocks.getAuthUser.mockResolvedValue(empleado);

    const guard = await requireAdmin();

    expect(guard.ok).toBe(false);
    if (guard.ok) return;
    expect(guard.response.status).toBe(403);
  });

  it("says nothing about roles in the 403 body", async () => {
    mocks.getAuthUser.mockResolvedValue(empleado);

    const guard = await requireAdmin();
    if (guard.ok) throw new Error("expected a refusal");

    const body = await guard.response.json();
    // A 403 that names the required role tells an attacker what to steal.
    expect(body).toEqual({ success: false, error: ERROR_MESSAGES.FORBIDDEN });
    expect(JSON.stringify(body)).not.toContain("ADMIN");
    expect(JSON.stringify(body)).not.toContain("EMPLEADO");
  });

  it("refuses an anonymous caller with 401, not 403", async () => {
    mocks.getAuthUser.mockResolvedValue(null);

    const guard = await requireAdmin();
    if (guard.ok) throw new Error("expected a refusal");

    // 401 means "who are you", 403 means "not you" — conflating them tells an
    // anonymous prober that the endpoint exists and is role-gated.
    expect(guard.response.status).toBe(401);
    await expect(guard.response.json()).resolves.toMatchObject({
      error: ERROR_MESSAGES.UNAUTHORIZED,
    });
  });

  it("never reaches the rate limiter for an anonymous caller", async () => {
    mocks.getAuthUser.mockResolvedValue(null);

    await requireAdmin();

    expect(mocks.enforceRateLimit).not.toHaveBeenCalled();
  });
});

describe("requireStaff", () => {
  it.each([
    ["ADMIN", admin],
    ["EMPLEADO", empleado],
  ])("lets a %s through", async (_label, user) => {
    mocks.getAuthUser.mockResolvedValue(user);

    await expect(requireStaff()).resolves.toEqual({ ok: true, user });
  });

  it("still refuses an anonymous caller", async () => {
    mocks.getAuthUser.mockResolvedValue(null);

    const guard = await requireStaff();
    if (guard.ok) throw new Error("expected a refusal");

    expect(guard.response.status).toBe(401);
  });
});

describe("ordering: authenticate, then spend budget, then authorize", () => {
  it("charges an EMPLEADO's rate limit even though the request is refused", async () => {
    mocks.getAuthUser.mockResolvedValue(empleado);

    await requireAdmin();

    // Otherwise a logged-in account gets an unlimited supply of cheap 403s to
    // map the permission model with.
    expect(mocks.enforceRateLimit).toHaveBeenCalledOnce();
  });

  it("returns the limiter's response before ever checking the role", async () => {
    const limited = Response.json({ success: false }, { status: 429 });
    mocks.enforceRateLimit.mockResolvedValue(limited);
    mocks.getAuthUser.mockResolvedValue(empleado);

    const guard = await requireAdmin();
    if (guard.ok) throw new Error("expected a refusal");

    expect(guard.response.status).toBe(429);
  });

  it("keys the limit by user id", async () => {
    await requireAdmin();

    expect(mocks.userOrAddressKey).toHaveBeenCalledWith(admin.id);
    expect(mocks.enforceRateLimit).toHaveBeenCalledWith(
      RATE_LIMITS.ADMIN,
      admin.id,
      ERROR_MESSAGES.TOO_MANY_REQUESTS
    );
  });

  it("uses the general admin budget by default", async () => {
    await requireStaff();

    expect(mocks.enforceRateLimit).toHaveBeenCalledWith(
      RATE_LIMITS.ADMIN,
      expect.anything(),
      expect.anything()
    );
  });

  it("honours a tighter policy and its own message", async () => {
    await requireAdmin({
      policy: RATE_LIMITS.UPLOAD,
      message: ERROR_MESSAGES.TOO_MANY_UPLOADS,
    });

    expect(mocks.enforceRateLimit).toHaveBeenCalledWith(
      RATE_LIMITS.UPLOAD,
      admin.id,
      ERROR_MESSAGES.TOO_MANY_UPLOADS
    );
  });
});
