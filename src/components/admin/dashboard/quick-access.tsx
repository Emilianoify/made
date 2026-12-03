import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { navItemsFor } from "@/constants/admin-nav";
import type { Role } from "@/generated/prisma/client";

interface QuickAccessProps {
  role: Role;
}

/** The sidebar's sections as cards, minus the dashboard you are already on. */
export default function QuickAccess({ role }: QuickAccessProps) {
  const items = navItemsFor(role).filter((item) => item.href !== "/dashboard");

  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold text-foreground">Accesos rápidos</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center gap-4 rounded-lg border border-border bg-card p-4 transition-colors hover:border-gold hover:bg-gold-soft focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gold-soft text-gold-text">
              <item.icon size={20} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium text-foreground">{item.label}</span>
              <span className="truncate text-sm text-muted-foreground">{item.description}</span>
            </span>
            <ChevronRight
              size={18}
              className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
