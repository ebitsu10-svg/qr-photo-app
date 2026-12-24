import { signIn, auth } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { AuthError } from "next-auth";
import Link from "next/link";
import { AuthShell } from "@/components/Brand";
import { getDictionary, isLocale } from "../../dictionaries";
import type { Metadata } from "next";

type Params = Promise<{ lang: string }>;
type SearchParams = Promise<{ callbackUrl?: string; error?: string; mode?: string; reset?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang } = await params;
  return { title: lang === "es" ? "Iniciar sesión" : "Sign in" };
}

export default async function SignInPage({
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

  const useMagicLink = sp.mode === "magic";

  function errorMessage(error?: string) {
    if (!error) return null;
    if (error === "CredentialsSignin") return d.errorCredentials;
    if (error === "EmailSignin") return d.errorEmail;
    return d.errorDefault;
  }
  const errMsg = errorMessage(sp.error);
  const resetSuccess = sp.reset === "1";

  const callbackQuery = sp.callbackUrl
    ? `?callbackUrl=${encodeURIComponent(sp.callbackUrl)}`
    : "";

  return (
    <AuthShell lang={lang} title={d.signInTitle}>
        {resetSuccess && (
          <div className="notice notice-success">
            {d.resetSuccess}
          </div>
        )}
        {errMsg && (
          <div className="notice notice-error">
            {errMsg}
          </div>
        )}

        {useMagicLink ? (
          <>
            <form
              action={async (formData: FormData) => {
                "use server";
                const email = formData.get("email") as string;
                const cb = (formData.get("callbackUrl") as string) || `/${lang}/dashboard`;
                try {
                  await signIn("resend", { email, redirectTo: cb });
                } catch (error) {
                  if (error instanceof AuthError) {
                    redirect(`/${lang}/auth/signin?mode=magic&error=${error.type}&callbackUrl=${encodeURIComponent(cb)}`);
                  }
                  throw error;
                }
              }}
              className="space-y-4"
            >
              <input type="hidden" name="callbackUrl" value={sp.callbackUrl ?? `/${lang}/dashboard`} />
              <p className="text-center text-sm text-body">{d.magicLinkHint}</p>
              <div>
                <label htmlFor="email" className="field-label">
                  {d.emailLabel}
                </label>
                <input id="email" name="email" type="email" autoComplete="email" required
                  placeholder={d.emailPlaceholder}
                  className="field"
                />
              </div>
              <button type="submit"
                className="btn btn-primary w-full">
                {d.sendMagicLink}
              </button>
            </form>
            <p className="text-center text-sm text-body">
              <Link href={`/${lang}/auth/signin${callbackQuery}`}
                className="link">
                {d.usePassword}
              </Link>
            </p>
          </>
        ) : (
          <>
            <form
              action={async (formData: FormData) => {
                "use server";
                const email = formData.get("email") as string;
                const password = formData.get("password") as string;
                const cb = (formData.get("callbackUrl") as string) || `/${lang}/dashboard`;
                try {
                  await signIn("credentials", { email, password, redirectTo: cb });
                } catch (error) {
                  if (error instanceof AuthError) {
                    const cbQuery = cb ? `&callbackUrl=${encodeURIComponent(cb)}` : "";
                    redirect(`/${lang}/auth/signin?error=${error.type}${cbQuery}`);
                  }
                  throw error;
                }
              }}
              className="space-y-4"
            >
              <input type="hidden" name="callbackUrl" value={sp.callbackUrl ?? `/${lang}/dashboard`} />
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
                <input id="password" name="password" type="password" autoComplete="current-password" required
                  placeholder={d.passwordPlaceholder}
                  className="field"
                />
              </div>
              <div className="flex justify-end">
                <Link href={`/${lang}/auth/forgot-password`}
                  className="link text-sm">
                  {d.forgotPassword}
                </Link>
              </div>
              <button type="submit"
                className="btn btn-primary w-full">
                {d.signInButton}
              </button>
            </form>

            <div className="space-y-3 text-center text-sm text-body">
              <p>
                {d.noAccount}{" "}
                <Link href={`/${lang}/auth/signup${callbackQuery}`}
                  className="link">
                  {d.createOne}
                </Link>
              </p>
              <p>
                <Link
                  href={`/${lang}/auth/signin?mode=magic${sp.callbackUrl ? `&callbackUrl=${encodeURIComponent(sp.callbackUrl)}` : ""}`}
                  className="link">
                  {d.useMagicLink}
                </Link>
              </p>
            </div>
          </>
        )}
    </AuthShell>
  );
}
