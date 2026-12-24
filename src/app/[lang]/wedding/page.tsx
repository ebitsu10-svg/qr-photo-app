import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, isLocale } from "../dictionaries";
import { AdCtaLink } from "@/components/AdCtaLink";
import { Wordmark } from "@/components/Brand";
import { IconTile } from "@/components/Icon";
import { HeroVisual, SiteFooter, Steps } from "@/components/Marketing";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Wedding Guest Photo Sharing — QR Code, No App Required",
  description:
    "Every wedding guest's photos, automatically collected in one place. Guests scan a QR code and upload from their phone — no app, no account.",
};

export default async function WeddingLandingPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const d = dict.weddingLanding;

  return (
    <>
      {/* The logo isn't a link: this ad page has no nav to wander off to */}
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6">
        <Wordmark />
      </header>

      <main>
        {/* Hero — single message, single CTA */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-10 pb-20 sm:px-6 sm:pt-16 sm:pb-28 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="text-sm font-semibold text-accent">{d.badge}</p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tighter text-balance text-ink sm:text-5xl">
              {d.heroTitle}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-body">{d.heroSubtitle}</p>
            <AdCtaLink href={`/${lang}/auth/signin`} className="btn btn-primary btn-lg mt-9 w-full sm:w-auto">
              {d.cta}
            </AdCtaLink>
            <p className="mt-6 text-sm text-subtle">{d.trustLine}</p>
          </div>
          <HeroVisual />
        </section>

        {/* Value props */}
        <section className="bg-sunken/60 py-20 sm:py-28">
          <div className="mx-auto grid max-w-6xl gap-5 px-4 sm:px-6 md:grid-cols-3">
            {d.valueProps.map((v) => (
              <div key={v.title} className="card p-7">
                <IconTile emoji={v.emoji} />
                <h2 className="mt-5 text-lg font-semibold tracking-tight text-ink">{v.title}</h2>
                <p className="mt-2 text-body">{v.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <h2 className="section-title">{d.howItWorksTitle}</h2>
          <Steps steps={d.steps} />
        </section>

        {/* Pricing + second (final) CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 sm:pb-28">
          <div className="card px-6 py-14 text-center sm:px-12 sm:py-20">
            <h2 className="section-title">{d.pricingTitle}</h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-body">{d.pricingSubtitle}</p>
            <AdCtaLink href={`/${lang}/auth/signin`} className="btn btn-primary btn-lg mt-9">
              {d.pricingCta}
            </AdCtaLink>
          </div>
        </section>
      </main>

      {/* Minimal footer — legal only, nothing to click away to */}
      <SiteFooter copyright={d.footerCopyright}>
        <Link href={`/${lang}/terms`}>{d.footerTerms}</Link>
        <Link href={`/${lang}/privacy`}>{d.footerPrivacy}</Link>
      </SiteFooter>
    </>
  );
}
