"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBrandName } from "@/components/brand-provider";
import { isNavItemActive, navItemsFor } from "@/constants/admin-nav";
import { cn } from "@/lib/utils";
import type { Role } from "@/generated/prisma/client";

interface SidebarProps {
  role: Role;
  /** Icon-only rail: labels hidden, kept as each link's accessible name. */
  collapsed?: boolean;
  onNavigate?: () => void;
}

export default function Sidebar({ role, collapsed = false, onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const siteName = useBrandName();
  const items = navItemsFor(role);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-sidebar text-sidebar-foreground">
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-sidebar-border",
          collapsed ? "justify-center" : "px-4"
        )}
      >
        <span
          className="truncate text-lg font-bold text-sidebar-foreground"
          title={collapsed ? siteName : undefined}
        >
          {collapsed ? siteName.charAt(0) : siteName}
        </span>
      </div>

      <nav className={cn("flex flex-1 flex-col gap-1 py-4", collapsed ? "px-2" : "px-3")}>
        {items.map((item) => {
          const active = isNavItemActive(item, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 whitespace-nowrap rounded-lg py-2.5 text-sm font-medium transition-colors",
                collapsed ? "justify-center px-0" : "px-3",
                active
                  ? "bg-sidebar-accent text-sidebar-primary"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              )}
            >
              <item.icon size={18} className="shrink-0" />
              {!collapsed && item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
