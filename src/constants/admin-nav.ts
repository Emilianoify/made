import {
  LayoutDashboard,
  Package,
  FolderOpen,
  ClipboardList,
  Clock,
  CreditCard,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { ADMIN_ONLY_ROUTES } from "@/constants/auth";
import type { Role } from "@/generated/prisma/client";

export interface AdminNavItem {
  href: string;
  label: string;
  /** One line for the dashboard's quick-access cards. */
  description: string;
  icon: LucideIcon;
  /** Active only on an exact match (the dashboard root). */
  exact?: boolean;
}

/** The admin sections: the sidebar, the header title and the dashboard cards. */
export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  { href: "/dashboard", label: "Dashboard", description: "Resumen del negocio", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/products", label: "Productos", description: "Precios, fotos y disponibilidad", icon: Package },
  { href: "/dashboard/categories", label: "Categorías", description: "Secciones y orden del menú", icon: FolderOpen },
  { href: "/dashboard/orders", label: "Pedidos", description: "Aceptar y seguir pedidos", icon: ClipboardList },
  { href: "/dashboard/hours", label: "Horarios", description: "Horario semanal y excepciones", icon: Clock },
  { href: "/dashboard/payment-methods", label: "Medios de pago", description: "Cómo te pueden pagar", icon: CreditCard },
  { href: "/dashboard/settings", label: "Configuración", description: "Cuenta y apariencia", icon: Settings },
];

/**
 * Sections a role may open. Derived from the same list the proxy bounces on,
 * so a section can never be linked here and blocked there.
 */
export function navItemsFor(role: Role): readonly AdminNavItem[] {
  return role === "ADMIN"
    ? ADMIN_NAV_ITEMS
    : ADMIN_NAV_ITEMS.filter((item) => !ADMIN_ONLY_ROUTES.includes(item.href));
}

export function isNavItemActive(item: AdminNavItem, pathname: string): boolean {
  return item.exact ? pathname === item.href : pathname.startsWith(item.href);
}
