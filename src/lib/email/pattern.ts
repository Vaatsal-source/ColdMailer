/**
 * Founder-address patterns: generate the likely addresses for a name, and learn a company's
 * pattern from a known example. Pure and dependency-free, so it runs in the browser (nothing a
 * user pastes ever leaves their machine) and in plain-Node tests.
 */

export type PatternId = "first" | "first.last" | "firstlast" | "flast" | "first_last" | "firstl" | "last";

/** Most common shapes first. This order is an assumption, not measured data: see `npm run eval:emails`. */
export const ORDER: PatternId[] = ["first", "first.last", "firstlast", "flast", "first_last", "firstl", "last"];

const BUILD: Record<PatternId, (f: string, l: string) => string> = {
  first: (f) => f,
  "first.last": (f, l) => `${f}.${l}`,
  firstlast: (f, l) => `${f}${l}`,
  flast: (f, l) => `${f[0]}${l}`,
  first_last: (f, l) => `${f}_${l}`,
  firstl: (f, l) => `${f}${l[0]}`,
  last: (_f, l) => l,
};

const ascii = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");

export function splitName(fullName: string): { first: string; last: string } | null {
  const parts = fullName.trim().split(/\s+/);
  const first = ascii(parts[0] ?? "");
  if (!first) return null;
  return { first, last: parts.length > 1 ? ascii(parts[parts.length - 1]) : "" };
}

/** Local part for one pattern, or null if the name cannot produce it (no surname). */
export function localPart(fullName: string, pattern: PatternId): string | null {
  const n = splitName(fullName);
  if (!n) return null;
  const needsLast = pattern !== "first";
  if (needsLast && !n.last) return null;
  return BUILD[pattern](n.first, n.last) || null;
}

/** Candidate addresses for a founder, with a preferred (learned) pattern moved to the front. */
export function candidates(fullName: string, domain: string, preferred?: PatternId | null): { pattern: PatternId; address: string }[] {
  const order = preferred ? [preferred, ...ORDER.filter((p) => p !== preferred)] : ORDER;
  return order.flatMap((pattern) => {
    const local = localPart(fullName, pattern);
    return local ? [{ pattern, address: `${local}@${domain}` }] : [];
  });
}

/**
 * Which pattern produced a known address for a known person? Returns null if none matches, so a
 * misspelt name or a nickname address never teaches a wrong pattern.
 */
export function inferPattern(knownName: string, knownAddress: string): { pattern: PatternId; domain: string } | null {
  const [local, domain] = knownAddress.trim().toLowerCase().split("@");
  if (!local || !domain || !domain.includes(".")) return null;
  const pattern = ORDER.find((p) => localPart(knownName, p) === local);
  return pattern ? { pattern, domain } : null;
}
