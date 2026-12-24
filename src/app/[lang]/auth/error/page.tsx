import Link from "next/link";
import { notFound } from "next/navigation";
import { AuthShell } from "@/components/Brand";
import { getDictionary, isLocale } from "../../dictionaries";
import type { Metadata } from "next";

type Params = Promise<{ lang: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang } = await params;
  return { title: lang === "es" ? "Error de autenticación" : "Auth error" };
}

export default async function AuthErrorPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ error?: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const sp = await searchParams;
  const dict = await getDictionary(lang);
  const d = dict.auth;

  return (
    <AuthShell lang={lang} title={d.errorTitle}>
      <p className="text-center text-body">{sp.error ?? d.errorDefault}</p>
      <Link href={`/${lang}/auth/signin`} className="btn btn-primary w-full">
        {d.tryAgain}
      </Link>
    </AuthShell>
  );
}
