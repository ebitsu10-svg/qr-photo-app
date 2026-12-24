import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getDictionary, isLocale } from "../dictionaries";
import { Icon, IconTile } from "@/components/Icon";
import { ManageSubscriptionButton } from "@/components/ManageSubscriptionButton";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My Events" };

export default async function DashboardPage({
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

  const [events, user] = await Promise.all([
    db.event.findMany({
      where: { ownerId: userId },
      include: { _count: { select: { photos: true } } },
      orderBy: { createdAt: "desc" },
    }),
    db.user.findUnique({ where: { id: userId }, select: { plan: true } }),
  ]);

  const isPro = user?.plan === "pro";

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="page-title">{d.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="text-body">
              {events.length === 0
                ? d.noEventsDesc
                : `${events.length} ${events.length === 1 ? d.event : d.events}`}
            </p>
            {isPro ? (
              <>
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">Pro</span>
                <ManageSubscriptionButton
                  label={d.manageSubscription}
                  loadingLabel={d.redirecting}
                  returnPath={`/${lang}/dashboard`}
                />
              </>
            ) : (
              <Link href={`/${lang}/dashboard/upgrade`}
                className="link text-sm">
                {d.upgradeLabel}
              </Link>
            )}
          </div>
        </div>
        <Link
          href={`/${lang}/dashboard/events/new`}
          className="btn btn-primary"
        >
          {d.newEvent}
        </Link>
      </div>

      {events.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-20 text-center">
          <IconTile emoji="🎉" />
          <h2 className="mt-6 text-xl font-semibold tracking-tight text-ink">{d.noEventsTitle}</h2>
          <p className="mt-2 text-body">{d.noEventsDesc}</p>
          <Link
            href={`/${lang}/dashboard/events/new`}
            className="btn btn-primary mt-8"
          >
            {d.createFirstEvent}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <Link
              key={event.id}
              href={`/${lang}/dashboard/events/${event.slug}`}
              className="card group flex flex-col p-6 transition-shadow hover:shadow-lift"
            >
              <div className="flex items-start justify-between">
                <div className="space-y-1 min-w-0">
                  <h2 className="truncate text-lg font-semibold tracking-tight text-ink transition-colors group-hover:text-accent">
                    {event.name}
                  </h2>
                  <p className="truncate text-sm text-subtle">/{event.slug}</p>
                </div>
                <span className={`ml-3 shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                  event.active
                    ? "bg-accent-soft text-accent"
                    : "bg-sunken text-subtle"
                }`}>
                  {event.active ? d.active : d.inactive}
                </span>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-body">
                <span className="flex items-center gap-1.5"><Icon name="camera" className="size-4 text-subtle" /> {event._count.photos} {event._count.photos === 1 ? d.photo : d.photos}</span>
                <span className="flex items-center gap-1.5"><Icon name="scan" className="size-4 text-subtle" /> {event.scanCount} {event.scanCount === 1 ? d.scan : d.scans}</span>
                <span className="ml-auto text-subtle">
                  {new Date(event.createdAt).toLocaleDateString(lang === "es" ? "es-MX" : "en-US")}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
