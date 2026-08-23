"use client";

import { useState } from "react";
import Sidebar from "@/components/admin/sidebar";
import AdminHeader from "@/components/admin/admin-header";
import { Sheet, SheetContent } from "@/components/ui/sheet";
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

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border lg:flex">
        <Sidebar role={role} />
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <Sidebar role={role} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <AdminHeader onMenuToggle={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
