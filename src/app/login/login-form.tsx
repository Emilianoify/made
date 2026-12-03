"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { RESTAURANT } from "@/constants/restaurant";
import { useBrandLogo } from "@/components/brand-provider";
import { ERROR_MESSAGES } from "@/constants/error";
import { SUCCESS_MESSAGES } from "@/constants/success";

export default function LoginForm() {
  const logoUrl = useBrandLogo();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // The server page only refuses a signed-in visitor when it actually runs. A
  // page restored from the browser's back/forward cache skips it and shows the
  // form again, so a restore reloads to let the server decide.
  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password.trim()) {
      setError(ERROR_MESSAGES.LOGIN_FIELDS_REQUIRED);
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        // The API's 429 already carries its own Spanish message in the failure
        // envelope. The fallback only matters when the body is not our envelope
        // at all — e.g. a rate limit applied by the reverse proxy in front of
        // the app — which would otherwise read as a generic connection error.
        setError(
          data?.error ??
            (res.status === 429
              ? ERROR_MESSAGES.TOO_MANY_LOGIN_ATTEMPTS
              : ERROR_MESSAGES.CONNECTION_ERROR_RETRY)
        );
        return;
      }

      // Replace, not push: /login must not stay in history behind the dashboard,
      // or Back returns to the form with the session still active.
      router.replace("/dashboard");
    } catch {
      setError(ERROR_MESSAGES.CONNECTION_ERROR_RETRY);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-background px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-card border border-border rounded-xl p-6 flex flex-col gap-4"
      >
        <div className="flex flex-col items-center gap-3">
          {/*
            The wordmark is cream on transparent — roughly 1.2:1 against a white
            card, which is to say invisible. The mark needs a dark ground, so it
            gets one here rather than being quietly unreadable.
          */}
          <div className="flex size-20 items-center justify-center rounded-full bg-primary">
            <Image
              src={logoUrl}
              loading="eager"
              alt=""
              width={64}
              height={64}
              className="size-16 object-contain"
            />
          </div>
          <h1 className="text-xl font-bold text-foreground">
            {RESTAURANT.name} — Admin
          </h1>
        </div>

        {error && (
          <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2 text-center">
            {error}
          </p>
        )}

        <label className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="border border-border rounded-lg px-3 py-2 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-gold/40"
            autoComplete="email"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Contraseña</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="border border-border rounded-lg px-3 py-2 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-gold/40"
            autoComplete="current-password"
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="bg-primary text-primary-foreground py-2.5 rounded-lg font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {submitting ? SUCCESS_MESSAGES.LOADING_IN : "Ingresar"}
        </button>
      </form>
    </div>
  );
}
