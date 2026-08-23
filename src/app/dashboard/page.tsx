import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";

/**
 * The dashboard has no landing screen of its own; it drops you at the first
 * section you can actually use.
 *
 * That has to depend on the role. Sending everyone to /dashboard/products —
 * which is admin-only — would bounce an EMPLEADO straight back here, and back
 * to products, forever.
 */
export default async function DashboardPage() {
  const user = await getAuthUser();

  // No session: the layout renders SessionExpired, which clears the cookies.
  // Redirecting from here instead would race it and reintroduce the loop.
  if (!user) return null;

  redirect(user.role === "ADMIN" ? "/dashboard/products" : "/dashboard/orders");
}
