"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import PageHeader from "@/components/admin/page-header";
import api from "@/lib/axios";
import { getApiErrorMessage } from "@/lib/api-error";
import { ERROR_MESSAGES } from "@/constants/error";
import { SUCCESS_MESSAGES } from "@/constants/success";
import type { ApiResponse } from "@/types/api";

export default function SettingsPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!currentPassword || !newPassword) {
      setError(ERROR_MESSAGES.SETTINGS_FIELDS_REQUIRED);
      return;
    }

    if (newPassword.length < 6) {
      setError(ERROR_MESSAGES.PASSWORD_TOO_SHORT);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(ERROR_MESSAGES.PASSWORDS_DO_NOT_MATCH);
      return;
    }

    setSubmitting(true);

    try {
      const res = await api.post<ApiResponse<null>>("/auth/change-password", {
        currentPassword,
        newPassword,
      });

      if (!res.data.success) {
        setError(res.data.error);
        return;
      }

      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Configuración"
        description="Administrá tu cuenta"
      />

      <div className="max-w-md">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          Cambiar contraseña
        </h2>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {success && (
            <p className="text-sm text-success bg-success/10 rounded-lg px-3 py-2">
              {SUCCESS_MESSAGES.PASSWORD_UPDATED}
            </p>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="current-password">Contraseña actual</Label>
            <Input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="new-password">Nueva contraseña</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="confirm-password">Confirmar nueva contraseña</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>

          <Button type="submit" disabled={submitting} className="w-fit">
            {submitting ? SUCCESS_MESSAGES.SAVING : "Cambiar contraseña"}
          </Button>
        </form>
      </div>
    </div>
  );
}
