type Row = Record<string, unknown>;

/** Evaluate the parts of a Prisma `where` that the nightly jobs use. */
export function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === "OR") return (want as Row[]).some((w) => matches(row, w));
    const value = row[key];
    if (want === null || typeof want !== "object") return (value ?? null) === want;
    const filter = want as Row;
    if ("lt" in filter) return value != null && (value as Date) < (filter.lt as Date);
    if ("not" in filter) return value !== filter.not;
    return matches(value as Row, filter);
  });
}
