"use client";

import { useState } from "react";
import { useSearchParams, useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { AuthShell } from "@/components/Brand";

const COPY = {
  en: {
    title: "Set a new password",
    newPasswordLabel: "New password",
    confirmLabel: "Confirm password",
    placeholder: "At least 8 characters",
    confirmPlaceholder: "••••••••",
    submit: "Set new password",
    saving: "Saving…",
    mismatch: "Passwords do not match.",
    invalid: "This reset link is invalid or has expired.",
    requestNew: "Request a new one",
    networkError: "Network error. Please try again.",
  },
  es: {
    title: "Establece una nueva contraseña",
    newPasswordLabel: "Nueva contraseña",
    confirmLabel: "Confirmar contraseña",
    placeholder: "Al menos 8 caracteres",
    confirmPlaceholder: "••••••••",
    submit: "Establecer nueva contraseña",
    saving: "Guardando…",
    mismatch: "Las contraseñas no coinciden.",
    invalid: "Este enlace de restablecimiento es inválido o ha vencido.",
    requestNew: "Solicitar uno nuevo",
    networkError: "Error de red. Por favor intenta de nuevo.",
  },
} as const;

type Locale = keyof typeof COPY;

export default function ResetPasswordPage() {
  const params = useParams<{ lang: string }>();
  const lang = (params.lang in COPY ? params.lang : "en") as Locale;
  const d = COPY[lang];

  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) { setError(d.mismatch); return; }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? d.networkError); return; }
      router.push(`/${lang}/auth/signin?reset=1`);
    } catch {
      setError(d.networkError);
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <AuthShell lang={lang}>
        <div className="space-y-4 text-center">
          <p className="text-body">{d.invalid}</p>
          <Link href={`/${lang}/auth/forgot-password`} className="link text-sm">
            {d.requestNew}
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell lang={lang} title={d.title}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="password" className="field-label">
              {d.newPasswordLabel}
            </label>
            <input id="password" type="password" autoComplete="new-password" required minLength={8}
              value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder={d.placeholder}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="confirm" className="field-label">
              {d.confirmLabel}
            </label>
            <input id="confirm" type="password" autoComplete="new-password" required minLength={8}
              value={confirm} onChange={(e) => setConfirm(e.target.value)}
              placeholder={d.confirmPlaceholder}
              className="field"
            />
          </div>
          {error && <p role="alert" className="notice notice-error">{error}</p>}
          <button type="submit" disabled={loading}
            className="btn btn-primary w-full">
            {loading ? d.saving : d.submit}
          </button>
        </form>
    </AuthShell>
  );
}
