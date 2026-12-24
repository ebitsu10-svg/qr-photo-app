import Link from "next/link";
import { notFound } from "next/navigation";
import { Wordmark } from "@/components/Brand";
import { IconTile } from "@/components/Icon";
import { HeroVisual, SiteFooter, Steps } from "@/components/Marketing";
import { getDictionary, isLocale } from "./dictionaries";

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const d = dict.home;

  return (
    <>
      <header className="sticky top-0 z-10 bg-canvas/85 backdrop-blur">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href={`/${lang}`}>
            <Wordmark />
          </Link>
          <div className="flex items-center gap-8 text-sm font-medium text-body">
            <a href="#how-it-works" className="hidden transition-colors hover:text-ink md:block">{d.howItWorksTitle}</a>
            <a href="#pricing" className="hidden transition-colors hover:text-ink md:block">{d.pricingTitle}</a>
            <Link href={`/${lang}/auth/signin`} className="btn btn-primary px-4 py-2">
              {d.getStarted}
            </Link>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-12 pb-20 sm:px-6 sm:pt-20 sm:pb-28 lg:grid-cols-2 lg:gap-16">
          <div>
            <h1 className="text-4xl font-semibold tracking-tighter text-balance text-ink sm:text-5xl lg:text-6xl">
              {d.heroTitle}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-body">{d.heroSubtitle}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href={`/${lang}/auth/signin`} className="btn btn-primary btn-lg">
                {d.getStarted}
              </Link>
              <Link href={`/${lang}/dashboard`} className="btn btn-secondary btn-lg">
                {d.dashboard}
              </Link>
            </div>
            <p className="mt-6 text-sm text-subtle">{d.freePlan}</p>
          </div>
          <HeroVisual />
        </section>

        {/* Use cases */}
        <section className="bg-sunken/60 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="section-title">{d.useCasesTitle}</h2>
            <p className="mt-4 max-w-2xl text-lg text-body">{d.useCasesSubtitle}</p>
            <ul className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
              {d.eventTypes.map((item) => (
                <li key={item.label} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                  <IconTile emoji={item.emoji} />
                  <span className="font-medium text-ink">{item.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-20 sm:px-6 sm:py-28">
          <h2 className="section-title">{d.howItWorksTitle}</h2>
          <Steps steps={d.steps} />
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-16 px-4 pb-20 sm:px-6 sm:pb-28">
          <div className="card px-6 py-14 text-center sm:px-12 sm:py-20">
            <h2 className="section-title">{d.pricingTitle}</h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-body">{d.pricingSubtitle}</p>
            <Link href={`/${lang}/auth/signin`} className="btn btn-primary btn-lg mt-9">
              {d.pricingCta}
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter copyright={d.footerCopyright}>
        <Link href={`/${lang}/terms`}>{d.footerTerms}</Link>
        <Link href={`/${lang}/privacy`}>{d.footerPrivacy}</Link>
        <a href={`mailto:${d.footerContact}`}>{d.footerContact}</a>
      </SiteFooter>
    </>
  );
}
