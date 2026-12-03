import { getAuthUser } from "@/lib/auth";
import PageHeader from "@/components/admin/page-header";
import PasswordForm from "@/components/admin/password-form";
import AppearanceSettings from "@/components/admin/appearance-settings";
import { Separator } from "@/components/ui/separator";

export default async function SettingsPage() {
  // The dashboard layout already turned away anyone without a session. The role
  // only decides what is shown; `PATCH /api/settings` enforces it on its own.
  const user = await getAuthUser();
  const isAdmin = user?.role === "ADMIN";

  return (
    <div>
      <PageHeader
        title="Configuración"
        description={isAdmin ? "Administrá tu cuenta y la apariencia del menú" : "Administrá tu cuenta"}
      />

      {isAdmin && (
        <>
          <AppearanceSettings />
          <Separator className="my-8" />
        </>
      )}

      <PasswordForm />
    </div>
  );
}
