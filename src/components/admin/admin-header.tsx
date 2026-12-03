"use client";

import { usePathname } from "next/navigation";
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ADMIN_NAV_ITEMS, isNavItemActive } from "@/constants/admin-nav";
import type { Role } from "@/generated/prisma/client";

interface AdminHeaderProps {
  role: Role;
  sidebarCollapsed: boolean;
  onMenuToggle: () => void;
  onSidebarToggle: () => void;
}

export default function AdminHeader({
  role,
  sidebarCollapsed,
  onMenuToggle,
  onSidebarToggle,
}: AdminHeaderProps) {
  const pathname = usePathname();
  const section = ADMIN_NAV_ITEMS.find((item) => isNavItemActive(item, pathname));
  const sidebarToggleLabel = sidebarCollapsed ? "Mostrar menú" : "Ocultar menú";

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    // A full replace, not a client navigation: the App Router keeps visited
    // pages for back/forward, so Back would otherwise show the dashboard again.
    // A fresh document has no such cache, and Back then goes to the server.
    window.location.replace("/login");
  }

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-4">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuToggle}
        aria-label="Abrir menú"
      >
        <Menu size={20} />
      </Button>

      <Button
        variant="ghost"
        size="icon"
        className="hidden lg:inline-flex"
        onClick={onSidebarToggle}
        aria-label={sidebarToggleLabel}
        title={sidebarToggleLabel}
      >
        {sidebarCollapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
      </Button>

      <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
        {section?.label}
      </span>

      <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
        {role === "ADMIN" ? "Admin" : "Empleado"}
      </span>

      <Button variant="ghost" size="sm" onClick={handleLogout}>
        <LogOut size={16} data-icon="inline-start" />
        Salir
      </Button>
    </header>
  );
}
