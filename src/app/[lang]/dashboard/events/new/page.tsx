import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateSlug } from "@/lib/qr";
import { PLAN_LIMITS } from "@/lib/stripe";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getDictionary, isLocale } from "../../../dictionaries";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "New Event" };

export default async function NewEventPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const session = await auth();
  if (!session?.user) redirect(`/${lang}/auth/signin`);
  const userId = (session.user as { id: string }).id;

  const dict = await getDictionary(lang);
  const d = dict.dashboard;

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { plan: true, _count: { select: { events: true } } },
  });

  const plan = (user?.plan ?? "free") as "free" | "pro";
  const maxEvents = PLAN_LIMITS[plan].maxEvents;
  const eventCount = user?._count?.events ?? 0;
  const atLimit = eventCount >= maxEvents;

  if (atLimit) {
    return (
      <div className="mx-auto max-w-xl space-y-8">
        <h1 className="page-title">{d.createEventTitle}</h1>
        <div className="card p-6 sm:p-8">
          <p className="text-lg font-semibold tracking-tight text-ink">{d.limitTitle}</p>
          <p className="mt-2 text-body">{d.limitDesc}</p>
          <Link
            href={`/${lang}/dashboard/upgrade`}
            className="btn btn-primary mt-6"
          >
            {d.upgradeButton}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <div>
        <h1 className="page-title">{d.createEventTitle}</h1>
        <p className="mt-2 text-body">{d.createEventSubtitle}</p>
      </div>

      <form
        action={async (formData: FormData) => {
          "use server";
          const session = await auth();
          if (!session?.user) redirect(`/${lang}/auth/signin`);
          const userId = (session.user as { id: string }).id;
          const name = (formData.get("name") as string).trim();
          const locale = (formData.get("locale") as string) || "en";
          if (!name) return;
          const slug = generateSlug(name);
          await db.event.create({ data: { ownerId: userId, name, slug } });
          redirect(`/${locale}/dashboard/events/${slug}`);
        }}
        className="card space-y-6 p-6 sm:p-8"
      >
        <input type="hidden" name="locale" value={lang} />
        <div>
          <label htmlFor="name" className="field-label">
            {d.eventNameLabel}
          </label>
          <input id="name" name="name" type="text" required maxLength={80}
            placeholder={d.eventNamePlaceholder}
            className="field"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="submit"
            className="btn btn-primary">
            {d.createEventButton}
          </button>
          <Link href={`/${lang}/dashboard`}
            className="btn btn-secondary">
            {d.cancel}
          </Link>
        </div>
      </form>
    </div>
  );
}
