import { auth, signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { Wordmark } from "@/components/Brand";
import { getDictionary, isLocale } from "../dictionaries";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const session = await auth();
  if (!session?.user) redirect(`/${lang}/auth/signin`);

  const userId = (session.user as typeof session.user & { id: string }).id;
  void db.user
    .update({ where: { id: userId }, data: { locale: lang } })
    .catch((err: unknown) => console.error("[dashboard] locale sync failed", err));

  const dict = await getDictionary(lang);
  const d = dict.nav;

  return (
    <div className="min-h-screen">
      <header className="bg-surface shadow-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href={`/${lang}/dashboard`}
          >
            <Wordmark name={d.brand} />
          </Link>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-subtle sm:block">
              {session.user.email}
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <button
                type="submit"
                className="cursor-pointer text-sm font-medium text-body transition-colors hover:text-ink"
              >
                {d.signOut}
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">{children}</main>
    </div>
  );
}
