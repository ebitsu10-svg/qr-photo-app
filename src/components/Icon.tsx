const PATHS = {
  alert: "M12 4 2.5 20h19zM12 10v4M12 17h.01",
  baby: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM9 11h.01M15 11h.01M9.5 15a3.5 3.5 0 0 0 5 0M12 3c-1.5 1.5-1 3 .5 3",
  building: "M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M3 21h18M9 7h.01M15 7h.01M9 11h.01M15 11h.01M10 21v-5h4v5",
  cake: "M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01",
  calendar: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 3v4M8 3v4M3 10h18",
  camera: "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3zM15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  cap: "M12 4 2 9l10 5 10-5zM6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v6",
  check: "m5 12.5 4.5 4.5L19 7.5",
  cross: "m7 7 10 10M17 7 7 17",
  download: "M12 4v11M7 11l5 5 5-5M4 20h16",
  phone: "M9 2h6a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 18h.01",
  ring: "M18 15a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM9 2.5h6L17 5l-5 4-5-4z",
  scan: "M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16",
  sparkles: "m11 4 1.9 5.1L18 11l-5.1 1.9L11 18l-1.9-5.1L4 11l5.1-1.9zM19 16v4M17 18h4",
  tree: "m12 3-5 6h2l-4 5h3l-4 5h16l-4-5h3l-4-5h2zM12 19v3",
  users: "M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.5a6.5 6.5 0 0 1 3.5 5.5",
} as const;

export type IconName = keyof typeof PATHS;

/** Decorative: always place it next to text that says the same thing. */
export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d={PATHS[name]} />
    </svg>
  );
}

// The translated copy marks each item with an emoji. Emoji look different on
// every device, so the site draws its own icon for the ones it knows.
const BY_EMOJI: Record<string, IconName> = {
  "🎂": "cake",
  "💍": "ring",
  "🎓": "cap",
  "👶": "baby",
  "🏢": "building",
  "🎉": "users",
  "🎄": "tree",
  "✨": "sparkles",
  "📸": "camera",
  "📱": "phone",
  "🗓️": "calendar",
};

export function IconTile({ emoji }: { emoji: string }) {
  const name = BY_EMOJI[emoji];
  return (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
      {name ? <Icon name={name} className="size-5.5" /> : <span aria-hidden="true">{emoji}</span>}
    </span>
  );
}
