"use client";

import { useEffect } from "react";

/**
 * Ends a session the server has already stopped honouring.
 *
 * The proxy runs at the edge and can only check that the access token verifies.
 * `getAuthUser` also reloads the user and rejects a token whose `tokenVersion`
 * or `role` no longer matches the database — which is exactly what makes a
 * password change or a demotion take effect immediately.
 *
 * So the two can disagree, and when they do a plain `redirect("/login")` is a
 * loop: the app sends you to the login page, the proxy sees a token that still
 * verifies and sends you back. Clearing the cookies is what actually settles
 * it, and only a route handler can do that — hence a component rather than a
 * redirect.
 */
export default function SessionExpired() {
  useEffect(() => {
    fetch("/api/auth/logout", { method: "POST" })
      .catch(() => {})
      .finally(() => {
        window.location.replace("/login");
      });
  }, []);

  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <p className="text-sm text-muted-foreground">Cerrando sesión…</p>
    </div>
  );
}
