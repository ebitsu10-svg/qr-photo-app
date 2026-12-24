import { generateQrDataUrl } from "@/lib/qr";
import { Icon } from "./Icon";

/** Decorative picture of the product: one QR code, many guests' photos. */
export async function HeroVisual() {
  const qr = await generateQrDataUrl("https://www.photosevents.com");
  const photo = "flex items-center justify-center rounded-xl";
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-md">
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className={`${photo} aspect-square bg-accent-soft text-accent`}><Icon name="cake" className="size-8" /></div>
        <div className={`${photo} col-span-2 bg-sunken text-subtle`}><Icon name="users" className="size-10" /></div>
        <div className={`${photo} col-span-2 row-span-2 aspect-square bg-white p-5 shadow-lift sm:p-7`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="" className="h-full w-full" />
        </div>
        <div className={`${photo} bg-sunken text-subtle`}><Icon name="ring" className="size-8" /></div>
        <div className={`${photo} bg-accent text-on-accent`}><Icon name="camera" className="size-8" /></div>
        <div className={`${photo} col-span-2 bg-sunken text-subtle`}><Icon name="cap" className="size-10" /></div>
        <div className={`${photo} aspect-square bg-accent-soft text-accent`}><Icon name="sparkles" className="size-8" /></div>
      </div>
    </div>
  );
}

export function Steps({ steps }: { steps: { title: string; body: string }[] }) {
  return (
    <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-12">
      {steps.map((step, i) => (
        <li key={step.title}>
          <span className="flex size-10 items-center justify-center rounded-lg bg-accent-soft font-semibold text-accent">
            {i + 1}
          </span>
          <h3 className="mt-5 text-lg font-semibold tracking-tight text-ink">{step.title}</h3>
          <p className="mt-2 text-body">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}

export function SiteFooter({ copyright, children }: { copyright: string; children: React.ReactNode }) {
  return (
    <footer className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col items-center gap-4 text-center text-sm text-subtle md:flex-row md:justify-between">
        <p>{copyright}</p>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 [&_a]:transition-colors [&_a:hover]:text-ink">
          {children}
        </div>
      </div>
    </footer>
  );
}
