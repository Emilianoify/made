import { readdirSync, readFileSync } from "node:fs";
import { join, posix, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The permission model, in one readable place.
 *
 * This reads the actual route files rather than calling them, on purpose. The
 * failure mode of authorization is silence: a route guarded one level too low
 * behaves perfectly in every test that logs in as an admin, and reads as
 * completely ordinary in review. Pinning the whole matrix means downgrading a
 * guard — or adding a route and forgetting one — fails here with the route
 * named, instead of shipping.
 *
 *   admin  — the owner. Anything that changes the business, plus revenue.
 *   staff  — any account. Working a shift: the order queue, own password.
 *   public — no session at all. The menu, and a customer placing an order.
 */
const EXPECTED: Record<string, Record<string, "admin" | "staff" | "public">> = {
  "auth/login/route.ts": { POST: "public" },
  "auth/logout/route.ts": { POST: "public" },
  "auth/refresh/route.ts": { POST: "public" },
  "auth/me/route.ts": { GET: "staff" },
  "auth/change-password/route.ts": { POST: "staff" },

  // The public menu.
  "categories/route.ts": { GET: "public", POST: "admin" },
  "categories/[id]/route.ts": { GET: "public", PATCH: "admin", DELETE: "admin" },
  "products/route.ts": { GET: "public", POST: "admin" },
  "products/[id]/route.ts": { GET: "public", PATCH: "admin", DELETE: "admin" },
  "payment-methods/route.ts": { GET: "public", POST: "admin" },
  "payment-methods/[id]/route.ts": { PATCH: "admin", DELETE: "admin" },
  "hours/route.ts": { GET: "public", PUT: "admin" },
  "hours/status/route.ts": { GET: "public" },
  "hours/exceptions/route.ts": { GET: "public", POST: "admin" },
  "hours/exceptions/[id]/route.ts": { PATCH: "admin", DELETE: "admin" },

  // Orders. Customers create them without an account; staff work the queue;
  // only the owner sees what it all added up to.
  "orders/route.ts": { GET: "staff", POST: "public" },
  "orders/[id]/route.ts": { PATCH: "staff" },
  "orders/bulk-status/route.ts": { PATCH: "staff" },
  "orders/stats/route.ts": { GET: "admin" },

  // The dashboard summary is open to staff, but only the owner's copy carries
  // money; the route strips it for everyone else.
  "dashboard/summary/route.ts": { GET: "staff" },

  // Images are menu content.
  "upload/route.ts": { POST: "admin", DELETE: "admin" },
  "settings/route.ts": { GET: "public", PATCH: "admin" },
};

const API_DIR = join(process.cwd(), "src", "app", "api");

function routeFiles(): string[] {
  return readdirSync(API_DIR, { recursive: true, encoding: "utf8" })
    .filter((entry) => entry.endsWith(`${sep}route.ts`) || entry === "route.ts")
    .map((entry) => entry.split(sep).join(posix.sep));
}

/** Maps each exported HTTP handler in a file to the guard it calls. */
function guardsOf(relativePath: string): Record<string, string> {
  const source = readFileSync(join(API_DIR, relativePath), "utf8");
  const handler = /export async function (GET|POST|PUT|PATCH|DELETE)\s*\(/g;

  const found: Array<{ method: string; start: number }> = [];
  for (const match of source.matchAll(handler)) {
    found.push({ method: match[1], start: match.index });
  }

  const guards: Record<string, string> = {};

  found.forEach((entry, i) => {
    const body = source.slice(entry.start, found[i + 1]?.start ?? source.length);

    if (body.includes("requireAdmin(")) guards[entry.method] = "admin";
    else if (body.includes("requireStaff(")) guards[entry.method] = "staff";
    else guards[entry.method] = "public";
  });

  return guards;
}

describe("every API route is guarded at the agreed level", () => {
  const files = routeFiles();

  it("covers every route file that exists", () => {
    // Adding a route without a decision here is itself the bug this catches.
    expect(files.sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it.each(files)("%s", (file) => {
    expect(guardsOf(file)).toEqual(EXPECTED[file]);
  });
});

describe("the shape of the matrix", () => {
  it("gates every write to the menu behind admin", () => {
    const menu = [
      "categories/route.ts",
      "categories/[id]/route.ts",
      "products/route.ts",
      "products/[id]/route.ts",
      "payment-methods/route.ts",
      "payment-methods/[id]/route.ts",
      "hours/route.ts",
      "hours/exceptions/route.ts",
      "hours/exceptions/[id]/route.ts",
      "upload/route.ts",
      "settings/route.ts",
    ];

    for (const file of menu) {
      for (const [method, level] of Object.entries(EXPECTED[file])) {
        if (method === "GET") continue;
        expect(`${file} ${method} → ${level}`).toBe(`${file} ${method} → admin`);
      }
    }
  });

  it("keeps revenue figures away from the counter", () => {
    expect(EXPECTED["orders/stats/route.ts"].GET).toBe("admin");
  });

  it("lets staff work the order queue", () => {
    expect(EXPECTED["orders/[id]/route.ts"].PATCH).toBe("staff");
    expect(EXPECTED["orders/bulk-status/route.ts"].PATCH).toBe("staff");
  });

  it("keeps customer order creation open, and reading them closed", () => {
    expect(EXPECTED["orders/route.ts"].POST).toBe("public");
    expect(EXPECTED["orders/route.ts"].GET).toBe("staff");
  });
});
