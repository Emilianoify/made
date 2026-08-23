"use client";

import { useState, useEffect } from "react";
import api from "@/lib/axios";
import type { ApiResponse } from "@/types/api";
import type { AuthUser } from "@/types/auth";

/**
 * The signed-in user, for pages that need to stop asking the API for things it
 * will refuse.
 *
 * This is presentation only. Hiding a panel is a courtesy to the person using
 * the app, not a control: `requireAdmin` on the route is what actually decides,
 * and it decides again on every request.
 *
 * `isAdmin` starts false and stays false until the answer arrives, so a
 * momentary flash never shows an EMPLEADO something that is about to vanish.
 */
export function useSession() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    api
      .get<ApiResponse<AuthUser>>("/auth/me")
      .then((res) => {
        if (!cancelled && res.data.success) setUser(res.data.data);
      })
      .catch(() => {
        // A failure here means no session, and the axios interceptor already
        // handles that. Nothing else to do but render as the lesser role.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { user, loading, isAdmin: user?.role === "ADMIN" };
}
