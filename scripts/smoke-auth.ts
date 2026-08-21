/**
 * Smoke test for the JWT secret configuration guard — run with `pnpm smoke:auth`.
 *
 * Deliberately does NOT load .env: it drives process.env itself so it can prove
 * each misconfiguration is rejected. The secrets in `src/lib/auth.ts` are read
 * per call rather than at module load, which is what makes that possible — and
 * which is also why a container can be built without secrets present.
 */

// Set before importing anything that reaches Prisma.
process.env.DATABASE_URL ??= "postgresql://unused:unused@localhost:5432/unused";

const VALID_A = "a".repeat(64);
const VALID_B = "b".repeat(64);

let failures = 0;

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

function expectThrow(label: string, fn: () => unknown, expected: string) {
  try {
    fn();
    check(label, false, "did not throw");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    check(label, message === expected, message);
  }
}

async function main(): Promise<void> {
  const { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } =
    await import("../src/lib/auth");
  const { ERROR_MESSAGES } = await import("../src/constants/error");

  const user = {
    id: "user_1",
    email: "admin@example.com",
    role: "ADMIN" as const,
    tokenVersion: 0,
  };

  // ── The guard this script exists for ────────────────────
  process.env.JWT_SECRET = VALID_A;
  process.env.JWT_REFRESH_SECRET = VALID_A;

  expectThrow(
    "identical secrets rejected when signing an access token",
    () => signAccessToken(user),
    ERROR_MESSAGES.JWT_SECRETS_IDENTICAL
  );
  expectThrow(
    "identical secrets rejected when signing a refresh token",
    () => signRefreshToken(user),
    ERROR_MESSAGES.JWT_SECRETS_IDENTICAL
  );

  // ── Presence and length, both secrets ───────────────────
  delete process.env.JWT_SECRET;
  process.env.JWT_REFRESH_SECRET = VALID_B;
  expectThrow(
    "missing JWT_SECRET rejected",
    () => signAccessToken(user),
    ERROR_MESSAGES.JWT_SECRET_NOT_SET
  );

  process.env.JWT_SECRET = "tooshort";
  expectThrow(
    "short JWT_SECRET rejected",
    () => signAccessToken(user),
    ERROR_MESSAGES.JWT_SECRET_TOO_SHORT
  );

  process.env.JWT_SECRET = VALID_A;
  delete process.env.JWT_REFRESH_SECRET;
  expectThrow(
    "missing JWT_REFRESH_SECRET rejected",
    () => signRefreshToken(user),
    ERROR_MESSAGES.JWT_REFRESH_SECRET_NOT_SET
  );

  process.env.JWT_REFRESH_SECRET = "tooshort";
  expectThrow(
    "short JWT_REFRESH_SECRET rejected",
    () => signRefreshToken(user),
    ERROR_MESSAGES.JWT_REFRESH_SECRET_TOO_SHORT
  );

  // A misconfiguration must also block the access-token path, not just the
  // refresh one — both secrets are validated together on purpose.
  expectThrow(
    "short JWT_REFRESH_SECRET also blocks access tokens",
    () => signAccessToken(user),
    ERROR_MESSAGES.JWT_REFRESH_SECRET_TOO_SHORT
  );

  // ── Correct configuration ───────────────────────────────
  process.env.JWT_SECRET = VALID_A;
  process.env.JWT_REFRESH_SECRET = VALID_B;

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  check("access token signs and verifies", verifyAccessToken(accessToken)?.sub === user.id);
  check("refresh token signs and verifies", verifyRefreshToken(refreshToken)?.sub === user.id);

  // The property the whole split exists for: a refresh token must not be
  // accepted where an access token is. It lives seven days instead of fifteen
  // minutes, so a stolen one would otherwise authenticate requests directly.
  check(
    "refresh token is NOT accepted as an access token",
    verifyAccessToken(refreshToken) === null
  );
  check(
    "access token is NOT accepted as a refresh token",
    verifyRefreshToken(accessToken) === null
  );

  check(
    "access token carries tokenVersion and role",
    verifyAccessToken(accessToken)?.tokenVersion === 0 &&
      verifyAccessToken(accessToken)?.role === "ADMIN"
  );

  console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error: unknown) => {
  console.error("Smoke test crashed:", error);
  process.exit(1);
});
