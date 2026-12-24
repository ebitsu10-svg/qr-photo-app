import Link from "next/link";
import { Icon } from "./Icon";

export function BrandMark({ className = "size-9" }: { className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-lg bg-accent text-on-accent ${className}`}>
      <Icon name="camera" className="size-1/2" />
    </span>
  );
}

export function Wordmark({ name = "PhotosEvents" }: { name?: string }) {
  return (
    <span className="flex items-center gap-2.5 font-semibold tracking-tight text-ink">
      <BrandMark />
      {name}
    </span>
  );
}

/** Centered layout shared by the sign-in, sign-up and password pages. */
export function AuthShell({
  lang,
  title,
  subtitle,
  children,
}: {
  lang: string;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-8">
        <div className="flex flex-col items-center text-center">
          <Link href={`/${lang}`} aria-label="PhotosEvents">
            <BrandMark className="size-12" />
          </Link>
          {title && <h1 className="mt-6 text-2xl font-semibold tracking-tight text-balance text-ink">{title}</h1>}
          {subtitle && <p className="mt-2 text-sm text-body">{subtitle}</p>}
        </div>
        <div className="card space-y-6 p-6 sm:p-8">{children}</div>
      </div>
    </main>
  );
}
