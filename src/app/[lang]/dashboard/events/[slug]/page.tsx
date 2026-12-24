import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateQrDataUrl, buildUploadUrl } from "@/lib/qr";
import { getPublicUrl } from "@/lib/r2";
import { notFound, redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getDictionary, isLocale } from "../../../dictionaries";
import { IconTile } from "@/components/Icon";
import type { Metadata } from "next";
import DownloadButton from "@/app/dashboard/events/[slug]/_components/DownloadButton";

type Params = Promise<{ lang: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  return { title: slug };
}

export default async function EventPage({ params }: { params: Params }) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();

  const session = await auth();
  if (!session?.user) redirect(`/${lang}/auth/signin`);

  const userId = (session.user as { id: string }).id;
  const dict = await getDictionary(lang);
  const d = dict.dashboard;

  const event = await db.event.findUnique({
    where: { slug },
    include: {
      photos: { orderBy: { uploadedAt: "desc" } },
      _count: { select: { photos: true } },
    },
  });

  if (!event || event.ownerId !== userId) notFound();

  const uploadUrl = buildUploadUrl(slug);
  const qrDataUrl = await generateQrDataUrl(uploadUrl);

  return (
    <div className="space-y-12">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-3 flex items-center gap-2 text-sm text-subtle">
            <Link href={`/${lang}/dashboard`} className="link">
              {d.eventsLink}
            </Link>
            <span>/</span>
            <span className="truncate">{event.name}</span>
          </div>
          <h1 className="page-title break-words">{event.name}</h1>
          <p className="mt-2 text-body">
            {event._count.photos} {event._count.photos === 1 ? d.photo : d.photos}
            {" · "}
            {event.scanCount} {event.scanCount === 1 ? d.scan : d.scans}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
          event.active
            ? "bg-accent-soft text-accent"
            : "bg-sunken text-subtle"
        }`}>
          {event.active ? d.active : d.inactive}
        </span>
      </div>

      {/* QR + upload link */}
      <div className="card flex flex-col gap-8 p-6 sm:flex-row sm:gap-10 sm:p-8">
        <div className="flex shrink-0 flex-col items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrDataUrl} alt={`QR code for ${event.name}`} width={184} height={184}
            className="rounded-lg ring-1 ring-line"
          />
          <a href={qrDataUrl} download={`${slug}-qr.png`}
            className="link text-sm">
            {d.downloadQr}
          </a>
        </div>
        <div className="flex min-w-0 flex-col justify-center gap-5">
          <div>
            <p className="text-lg font-semibold tracking-tight text-ink">{d.guestUploadLink}</p>
            <p className="mt-1 mb-4 text-body">{d.guestUploadLinkDesc}</p>
            <code className="block rounded-lg bg-sunken px-4 py-3 text-sm break-all text-ink">
              {uploadUrl}
            </code>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Link href={`/${lang}/upload/${slug}`} target="_blank"
              className="btn btn-secondary">
              {d.previewUpload}
            </Link>
          </div>
        </div>
      </div>

      {/* Photo gallery */}
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold tracking-tight text-ink">
            {d.photosTitle} ({event._count.photos})
          </h2>
          {event.photos.length > 0 && <DownloadButton slug={slug} />}
        </div>
        {event.photos.length === 0 ? (
          <div className="card flex flex-col items-center px-6 py-16 text-center">
            <IconTile emoji="📸" />
            <p className="mt-5 text-body">{d.noPhotos}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {event.photos.map((photo) => (
              <a key={photo.id} href={getPublicUrl(photo.r2Key)} target="_blank" rel="noopener noreferrer"
                className="group relative aspect-square overflow-hidden rounded-xl bg-sunken">
                <Image src={getPublicUrl(photo.r2Key)} alt={photo.filename} fill
                  className="object-cover transition-transform group-hover:scale-105"
                  sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
                />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
