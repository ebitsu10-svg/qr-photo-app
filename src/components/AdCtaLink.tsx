"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

// The query string is only known in the browser, and doesn't change while the
// landing page is open.
const subscribe = () => () => {};
const getQuery = () => window.location.search;
const getServerQuery = () => "";

// Carries ad-campaign query params (utm_source, fbclid, gclid, ...) from the
// landing page through to sign-up, so attribution survives the click.
export function AdCtaLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const query = useSyncExternalStore(subscribe, getQuery, getServerQuery);

  return (
    <Link href={`${href}${query}`} className={className}>
      {children}
    </Link>
  );
}
