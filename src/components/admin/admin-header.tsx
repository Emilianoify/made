"use client";

import { useRouter } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AdminHeaderProps {
  onMenuToggle: () => void;
}

export default function AdminHeader({ onMenuToggle }: AdminHeaderProps) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuToggle}
      >
        <Menu size={20} />
      </Button>

      <div className="flex-1" />

      <Button variant="ghost" size="sm" onClick={handleLogout}>
        <LogOut size={16} data-icon="inline-start" />
        Salir
      </Button>
    </header>
  );
}
