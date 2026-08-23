export const ACCESS_TOKEN_COOKIE = "access_token";
export const REFRESH_TOKEN_COOKIE = "refresh_token";

export const ACCESS_TOKEN_EXPIRY = "15m";
export const REFRESH_TOKEN_EXPIRY = "7d";

export const ACCESS_TOKEN_MAX_AGE = 15 * 60; // 15 minutes in seconds
export const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60; // 7 days in seconds

export const ARGON2_MEMORY_COST = 65536;
export const ARGON2_TIME_COST = 3;
export const ARGON2_PARALLELISM = 4;

export const JWT_SECRET_MIN_LENGTH = 32;

export const PROTECTED_ROUTES = ["/dashboard"];
export const AUTH_ROUTES = ["/login"];

/**
 * Dashboard sections an EMPLEADO has no business opening.
 *
 * This list drives navigation only — which links are rendered, and which URLs
 * bounce back to /dashboard when typed directly. It is NOT the security
 * boundary: every API route enforces its own level through `requireAdmin`, and
 * a page that renders without data is a nuisance, not a breach. Keep it in step
 * with the guards anyway, or the UI starts lying about what it can do.
 */
export const ADMIN_ONLY_ROUTES = [
  "/dashboard/products",
  "/dashboard/categories",
  "/dashboard/hours",
  "/dashboard/payment-methods",
];
