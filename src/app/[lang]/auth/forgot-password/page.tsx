"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/Brand";
import { useParams } from "next/navigation";

const COPY = {
  en: {
    title: "Forgot your password?",
    hint: "Enter your email and we'll send you a link to reset your password.",
    emailLabel: "Email address",
    emailPlaceholder: "you@example.com",
    submit: "Send reset link",
    sending: "Sending…",
    sent: (email: string) => `If an account exists for ${email}, we've sent a reset link. Check your inbox.`,
    back: "Back to sign in",
    networkError: "Network error. Please try again.",
  },
  es: {
    title: "¿Olvidaste tu contraseña?",
    hint: "Ingresa tu correo y te enviaremos un enlace para restablecerla.",
    emailLabel: "Correo electrónico",
    emailPlaceholder: "tú@ejemplo.com",
    submit: "Enviar enlace de restablecimiento",
    sending: "Enviando…",
    sent: (email: string) => `Si existe una cuenta para ${email}, enviamos un enlace. Revisa tu bandeja.`,
    back: "Volver a iniciar sesión",
    networkError: "Error de red. Por favor intenta de nuevo.",
  },
} as const;

type Locale = keyof typeof COPY;

export default function ForgotPasswordPage() {
  const params = useParams<{ lang: string }>();
  const lang = (params.lang in COPY ? params.lang : "en") as Locale;
  const d = COPY[lang];

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? d.networkError);
        return;
      }
      setSent(true);
    } catch {
      setError(d.networkError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell lang={lang} title={d.title}>
        {sent ? (
          <div className="space-y-4 text-center">
            <div className="notice notice-success">
              {d.sent(email)}
            </div>
            <Link href={`/${lang}/auth/signin`} className="link text-sm">
              {d.back}
            </Link>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-center text-sm text-body">{d.hint}</p>
              <div>
                <label htmlFor="email" className="field-label">
                  {d.emailLabel}
                </label>
                <input id="email" type="email" autoComplete="email" required
                  value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder={d.emailPlaceholder}
                  className="field"
                />
              </div>
              {error && <p role="alert" className="notice notice-error">{error}</p>}
              <button type="submit" disabled={loading}
                className="btn btn-primary w-full">
                {loading ? d.sending : d.submit}
              </button>
            </form>
            <p className="text-center text-sm">
              <Link href={`/${lang}/auth/signin`} className="link">
                {d.back}
              </Link>
            </p>
          </>
        )}
    </AuthShell>
  );
}
