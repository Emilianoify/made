"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  FolderOpen,
  ClipboardList,
  Clock,
  CreditCard,
  Settings,
} from "lucide-react";
import { RESTAURANT } from "@/constants/restaurant";
import { ADMIN_ONLY_ROUTES } from "@/constants/auth";
import { cn } from "@/lib/utils";
import type { Role } from "@/generated/prisma/client";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/products", label: "Productos", icon: Package },
  { href: "/dashboard/categories", label: "Categorías", icon: FolderOpen },
  { href: "/dashboard/orders", label: "Pedidos", icon: ClipboardList },
  { href: "/dashboard/hours", label: "Horarios", icon: Clock },
  { href: "/dashboard/payment-methods", label: "Medios de pago", icon: CreditCard },
  { href: "/dashboard/settings", label: "Configuración", icon: Settings },
] as const;

interface SidebarProps {
  role: Role;
  onNavigate?: () => void;
}

export default function Sidebar({ role, onNavigate }: SidebarProps) {
  const pathname = usePathname();

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  }

  // Derived from the same list the proxy bounces on, so a section can never be
  // linked here and blocked there.
  const items =
    role === "ADMIN"
      ? NAV_ITEMS
      : NAV_ITEMS.filter((item) => !ADMIN_ONLY_ROUTES.includes(item.href));

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="border-b border-sidebar-border px-4 py-5">
        <span className="text-lg font-bold text-sidebar-foreground">
          {RESTAURANT.name}
        </span>
        <span className="ml-2 text-xs text-sidebar-foreground/60">
          {role === "ADMIN" ? "Admin" : "Empleado"}
        </span>
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
        {items.map((item) => {
          const active = isActive(item.href, "exact" in item ? item.exact : false);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-primary"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              )}
            >
              <item.icon size={18} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
