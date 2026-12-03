import { getAuthUser } from "@/lib/auth";
import PageHeader from "@/components/admin/page-header";
import DashboardSummary from "@/components/admin/dashboard/dashboard-summary";
import QuickAccess from "@/components/admin/dashboard/quick-access";

/**
 * The landing screen for both roles. The role here only picks the layout;
 * `GET /api/dashboard/summary` decides on its own what each role may see.
 */
export default async function DashboardPage() {
  const user = await getAuthUser();

  // No session: the layout renders SessionExpired, which clears the cookies.
  if (!user) return null;

  return (
    <div>
      {/* PageHeader brings its own bottom margin; a parent gap would double it. */}
      <PageHeader title="Dashboard" description="Resumen del negocio" />
      <div className="flex flex-col gap-8">
        <DashboardSummary isAdmin={user.role === "ADMIN"} />
        <QuickAccess role={user.role} />
      </div>
    </div>
  );
}
