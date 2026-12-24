"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Icon } from "@/components/Icon";

// Translations are baked in at build time per locale via useParams.
// The actual strings come from the server page in a real app — here we
// inline them since this is a pure client component.
const DICT = {
  en: {
    title: "Upgrade to Pro",
    subtitle: "Unlock unlimited events and up to 1,000 photos for your account.",
    freePlanName: "Free",
    proMonthlyName: "Pro · Monthly",
    proMonthlyBadge: "Popular",
    proAnnualName: "Pro · Annual",
    proAnnualBadge: "Save 33%",
    chooseMonthly: "Choose Monthly →",
    chooseAnnual: "Choose Annual →",
    redirecting: "Redirecting…",
    stripeFooter:
      "Secure payment via Stripe. Cancel anytime from your Stripe billing portal. On the Free plan, photos are automatically deleted 1 year after upload.",
    networkError: "Network error. Please try again.",
    proFeatures: [
      "Unlimited events",
      "Up to 1,000 photos in total",
      "QR code generation",
      "Photos kept while you're on Pro",
      "Priority support",
    ],
    freeFeatures: [
      "1 event",
      "50 photos per event",
      "QR code generation",
      "Photos stored for 1 year",
    ],
    freeMissing: ["Unlimited events"],
  },
  es: {
    title: "Actualizar a Pro",
    subtitle: "Desbloquea eventos ilimitados y hasta 1,000 fotos para tu cuenta.",
    freePlanName: "Gratis",
    proMonthlyName: "Pro · Mensual",
    proMonthlyBadge: "Popular",
    proAnnualName: "Pro · Anual",
    proAnnualBadge: "Ahorra 33%",
    chooseMonthly: "Elegir mensual →",
    chooseAnnual: "Elegir anual →",
    redirecting: "Redirigiendo…",
    stripeFooter:
      "Pago seguro con Stripe. Cancela en cualquier momento desde tu portal de facturación de Stripe. En el plan Gratis, las fotos se eliminan automáticamente 1 año después de subirse.",
    networkError: "Error de red. Por favor intenta de nuevo.",
    proFeatures: [
      "Eventos ilimitados",
      "Hasta 1,000 fotos en total",
      "Generación de código QR",
      "Fotos guardadas mientras tengas Pro",
      "Soporte prioritario",
    ],
    freeFeatures: [
      "1 evento",
      "50 fotos por evento",
      "Generación de código QR",
      "Fotos guardadas 1 año",
    ],
    freeMissing: ["Eventos ilimitados"],
  },
} as const;

type Locale = keyof typeof DICT;

function Feature({ missing, children }: { missing?: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex gap-2.5 ${missing ? "text-subtle" : ""}`}>
      <Icon name={missing ? "cross" : "check"} className={`mt-0.5 size-4.5 ${missing ? "" : "text-accent"}`} />
      {missing ? <s>{children}</s> : <span>{children}</span>}
    </li>
  );
}

export default function UpgradePage() {
  const params = useParams<{ lang: string }>();
  const lang = (params.lang in DICT ? params.lang : "en") as Locale;
  const d = DICT[lang];

  const [loading, setLoading] = useState<"month" | "year" | null>(null);
  const [error, setError] = useState("");

  const handleUpgrade = async (interval: "month" | "year") => {
    setLoading(interval);
    setError("");
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interval }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? d.networkError);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError(d.networkError);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-10">
      <div>
        <h1 className="page-title">{d.title}</h1>
        <p className="mt-2 text-lg text-body">{d.subtitle}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Free */}
        <div className="card p-7">
          <p className="font-semibold text-ink">{d.freePlanName}</p>
          <p className="mt-3 text-4xl font-semibold tracking-tight text-ink">$0</p>
          <ul className="mt-7 mb-8 space-y-3 text-sm text-body">
            {d.freeFeatures.map((f) => <Feature key={f}>{f}</Feature>)}
            {d.freeMissing.map((f) => <Feature key={f} missing>{f}</Feature>)}
          </ul>
        </div>

        {/* Pro Monthly */}
        <div className="flex flex-col rounded-xl bg-surface p-7 shadow-lift ring-2 ring-accent">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold text-ink">{d.proMonthlyName}</p>
            <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-on-accent">
              {d.proMonthlyBadge}
            </span>
          </div>
          <p className="mt-3 text-4xl font-semibold tracking-tight text-ink">
            $9.99<span className="text-base font-normal tracking-normal text-subtle">/mo</span>
          </p>
          <ul className="mt-7 mb-8 space-y-3 text-sm text-body">
            {d.proFeatures.map((f) => <Feature key={f}>{f}</Feature>)}
          </ul>
          <button onClick={() => handleUpgrade("month")} disabled={loading !== null}
            className="btn btn-primary mt-auto w-full">
            {loading === "month" ? d.redirecting : d.chooseMonthly}
          </button>
        </div>

        {/* Pro Annual */}
        <div className="card flex flex-col p-7">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold text-ink">{d.proAnnualName}</p>
            <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
              {d.proAnnualBadge}
            </span>
          </div>
          <p className="mt-3 text-4xl font-semibold tracking-tight text-ink">
            $80<span className="text-base font-normal tracking-normal text-subtle">/yr</span>
          </p>
          <ul className="mt-7 mb-8 space-y-3 text-sm text-body">
            {d.proFeatures.map((f) => <Feature key={f}>{f}</Feature>)}
          </ul>
          <button onClick={() => handleUpgrade("year")} disabled={loading !== null}
            className="btn btn-secondary mt-auto w-full">
            {loading === "year" ? d.redirecting : d.chooseAnnual}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="notice notice-error">
          {error}
        </p>
      )}

      <p className="max-w-3xl text-sm text-subtle">{d.stripeFooter}</p>
    </div>
  );
}
