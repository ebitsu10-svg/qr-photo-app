import Link from "next/link";
import { notFound } from "next/navigation";
import { Wordmark } from "@/components/Brand";
import { getDictionary, isLocale } from "../dictionaries";
import type { Metadata } from "next";

type Params = Promise<{ lang: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang } = await params;
  return { title: lang === "es" ? "Términos y condiciones" : "Terms & Conditions" };
}

export default async function TermsPage({ params }: { params: Params }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const dict = await getDictionary(lang);
  const t = dict.terms;

  return (
    <main>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
        <div className="mb-12">
          <Wordmark />
        </div>
        <Link
          href={`/${lang}`}
          className="link text-sm"
        >
          {t.backHome}
        </Link>

        <h1 className="section-title mt-6">
          {t.title}
        </h1>
        <p className="mt-3 text-sm text-subtle">{t.lastUpdated}</p>

        <p className="mt-8 text-lg text-body">{t.intro}</p>

        <div className="mt-12 space-y-12">
          {t.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-xl font-semibold tracking-tight text-ink">
                {section.heading}
              </h2>
              <div className="mt-3 space-y-4 text-body">
                {section.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                {section.list.length > 0 && (
                  <ul className="list-disc space-y-1.5 pl-5">
                    {section.list.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                )}
                {section.afterList.map((p, i) => (
                  <p key={`after-${i}`}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-14">
          <Link
            href={`/${lang}/${t.viewOtherHref}`}
            className="link"
          >
            {t.viewOther} →
          </Link>
        </div>
      </div>
    </main>
  );
}
