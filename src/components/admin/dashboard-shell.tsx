"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/admin/sidebar";
import AdminHeader from "@/components/admin/admin-header";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useSidebarCollapsed } from "@/hooks/useSidebarCollapsed";
import { cn } from "@/lib/utils";
import type { Role } from "@/generated/prisma/client";

interface DashboardShellProps {
  role: Role;
  children: React.ReactNode;
}

/**
 * The interactive frame around every dashboard page.
 *
 * Split out from the layout so the layout itself can stay a server component
 * and read the session directly. Fetching the role from the client instead
 * would render the full admin navigation for a moment before removing it,
 * which reads as the app taking something away.
 */
export default function DashboardShell({ role, children }: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useSidebarCollapsed();

  // After logout, Back can restore this page whole from the browser's
  // back/forward cache, without asking the server. Reloading on a restore lets
  // the proxy and the layout decide again whether the session still exists.
  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-sidebar-border transition-[width] duration-200 ease-in-out lg:flex",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <Sidebar role={role} collapsed={collapsed} />
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <Sidebar role={role} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <AdminHeader
          role={role}
          sidebarCollapsed={collapsed}
          onMenuToggle={() => setMobileOpen(true)}
          onSidebarToggle={() => setCollapsed(!collapsed)}
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
