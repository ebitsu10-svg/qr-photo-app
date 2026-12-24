import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { BrandMark } from "@/components/Brand";
import { getDictionary, isLocale } from "../../dictionaries";
import { UploadForm } from "./_components/UploadForm";
import type { Metadata } from "next";

type Params = Promise<{ lang: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang, slug } = await params;
  const event = await db.event.findUnique({
    where: { slug },
    select: { name: true },
  });
  const label = lang === "es" ? "Subir fotos" : "Upload photos";
  return { title: event ? `${label} — ${event.name}` : label };
}

const MAX_FILES = 10;

export default async function UploadPage({ params }: { params: Params }) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();

  const event = await db.event.findUnique({
    where: { slug },
    select: { id: true, name: true, active: true },
  });

  if (!event) notFound();

  // Prisma only runs a query once it is awaited, so `void` alone does nothing.
  after(async () => {
    try {
      await db.event.update({ where: { slug }, data: { scanCount: { increment: 1 } } });
    } catch (err) {
      console.error("[upload page] scan count failed", err);
    }
  });

  const dict = await getDictionary(lang);
  const u = dict.upload;

  const formT = {
    tapToChoose: u.tapToChoose,
    formatsHint: u.formatsHint.replace("{max}", String(MAX_FILES)),
    uploadMore: u.uploadMore,
    networkError: u.networkError,
    fileTooLarge: u.fileTooLarge,
    photoFailed: u.photoFailed,
    unsupportedType: u.unsupportedType,
    serverError: u.serverError,
    rejected: u.rejected,
    upload: u.upload,
    photo: u.photo,
    photos: u.photos,
    preparing: u.preparing,
    uploading: u.uploading,
    successSingular: u.successSingular,
    successPlural: u.successPlural,
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-8">
        <div className="flex flex-col items-center text-center">
          <BrandMark className="size-12" />
          <h1 className="mt-6 text-3xl font-semibold tracking-tight text-balance break-words text-ink">{event.name}</h1>
          {event.active ? (
            <p className="mt-2 text-body">{u.uploadDesc}</p>
          ) : (
            <p className="mt-2 text-body">{u.closedDesc}</p>
          )}
        </div>

        {event.active ? (
          <UploadForm slug={slug} eventName={event.name} t={formT} />
        ) : (
          <div className="card px-8 py-12 text-center">
            <p className="text-body">{u.closedOrganizer}</p>
          </div>
        )}

        <p className="text-center text-xs text-subtle">{u.poweredBy}</p>
      </div>
    </main>
  );
}
