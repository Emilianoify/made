import { getAuthUser } from "@/lib/auth";
import DashboardShell from "@/components/admin/dashboard-shell";
import SessionExpired from "@/components/admin/session-expired";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Read on the server so the navigation is correct on its first paint. The
  // proxy already turns anonymous visitors away; this also catches a token that
  // verifies but whose user was deleted, demoted, or had its password changed
  // since — cases the edge cannot see. Those need the cookies cleared rather
  // than a redirect, or the proxy sends them straight back here.
  const user = await getAuthUser();

  if (!user) return <SessionExpired />;

  return <DashboardShell role={user.role}>{children}</DashboardShell>;
}
