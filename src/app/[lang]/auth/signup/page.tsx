import { signIn, auth } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { AuthError } from "next-auth";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";
import Link from "next/link";
import { AuthShell } from "@/components/Brand";
import { getDictionary, isLocale } from "../../dictionaries";
import type { Metadata } from "next";

type Params = Promise<{ lang: string }>;
type SearchParams = Promise<{ callbackUrl?: string; error?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang } = await params;
  return { title: lang === "es" ? "Crear cuenta" : "Create account" };
}

export default async function SignUpPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const session = await auth();
  const sp = await searchParams;
  const dict = await getDictionary(lang);
  const d = dict.auth;

  if (session?.user) redirect(sp.callbackUrl ?? `/${lang}/dashboard`);

  function errorMessage(error?: string) {
    if (!error) return null;
    if (error === "exists") return d.errorExists;
    if (error === "mismatch") return d.errorMismatch;
    if (error === "short") return d.errorShort;
    if (error === "terms") return d.errorTerms;
    return d.errorDefault;
  }
  const errMsg = errorMessage(sp.error);

  return (
    <AuthShell lang={lang} title={d.signUpTitle} subtitle={d.signUpSubtitle}>
        {errMsg && (
          <div className="notice notice-error">
            {errMsg}
          </div>
        )}

        <form
          action={async (formData: FormData) => {
            "use server";
            const email = (formData.get("email") as string).toLowerCase().trim();
            const password = formData.get("password") as string;
            const confirm = formData.get("confirm") as string;
            const agreeToTerms = formData.get("agreeToTerms") === "on";
            const callbackUrl = (formData.get("callbackUrl") as string) || `/${lang}/dashboard`;
            const locale = (formData.get("locale") as string) || "en";

            const base = `/${locale}/auth/signup?callbackUrl=${encodeURIComponent(callbackUrl)}&error=`;

            if (!agreeToTerms) redirect(base + "terms");
            if (password.length < 8) redirect(base + "short");
            if (password !== confirm) redirect(base + "mismatch");

            const existing = await db.user.findUnique({ where: { email } });
            if (existing) redirect(base + "exists");

            const hash = await bcrypt.hash(password, 12);
            await db.user.create({ data: { email, password: hash } });

            try {
              await signIn("credentials", { email, password, redirectTo: callbackUrl });
            } catch (error) {
              if (error instanceof AuthError) redirect(base + "default");
              throw error;
            }
          }}
          className="space-y-4"
        >
          <input type="hidden" name="callbackUrl" value={sp.callbackUrl ?? `/${lang}/dashboard`} />
          <input type="hidden" name="locale" value={lang} />

          <div>
            <label htmlFor="email" className="field-label">
              {d.emailLabel}
            </label>
            <input id="email" name="email" type="email" autoComplete="email" required
              placeholder={d.emailPlaceholder}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="password" className="field-label">
              {d.passwordLabel}
            </label>
            <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8}
              placeholder={d.passwordHint}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="confirm" className="field-label">
              {d.confirmPasswordLabel}
            </label>
            <input id="confirm" name="confirm" type="password" autoComplete="new-password" required
              placeholder={d.confirmPasswordPlaceholder}
              className="field"
            />
          </div>
          <div className="flex items-start gap-2">
            <input
              id="agreeToTerms"
              name="agreeToTerms"
              type="checkbox"
              required
              className="mt-0.5 size-4 shrink-0 accent-accent"
            />
            <label htmlFor="agreeToTerms" className="text-sm text-body">
              {d.agreeToTermsPrefix}{" "}
              <Link
                href={`/${lang}/terms`}
                className="link"
              >
                {d.agreeToTermsLink}
              </Link>
              .
            </label>
          </div>

          <button type="submit"
            className="btn btn-primary w-full">
            {d.createAccountButton}
          </button>
        </form>

        <p className="text-center text-sm text-body">
          {d.alreadyHaveAccount}{" "}
          <Link
            href={`/${lang}/auth/signin${sp.callbackUrl ? `?callbackUrl=${encodeURIComponent(sp.callbackUrl)}` : ""}`}
            className="link"
          >
            {d.signInLink}
          </Link>
        </p>
    </AuthShell>
  );
}
