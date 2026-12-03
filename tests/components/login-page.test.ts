import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  redirect: vi.fn((url: string) => {
    // The real redirect throws to abort rendering; the page relies on that.
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  LoginForm: () => null,
}));

vi.mock("@/lib/auth", () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/app/login/login-form", () => ({ default: mocks.LoginForm }));

const { default: LoginPage } = await import("@/app/login/page");

describe("/login page", () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset();
  });

  it("sends a signed-in user to the dashboard instead of the form", async () => {
    mocks.getAuthUser.mockResolvedValue({ id: "u1", email: "a@b.c", role: "EMPLEADO" });

    await expect(LoginPage()).rejects.toThrow("NEXT_REDIRECT:/dashboard");
    expect(mocks.redirect).toHaveBeenCalledExactlyOnceWith("/dashboard");
  });

  it("shows the form when there is no valid session", async () => {
    mocks.getAuthUser.mockResolvedValue(null);

    const element = (await LoginPage()) as ReactElement;

    expect(element.type).toBe(mocks.LoginForm);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
