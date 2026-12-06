import { inferPattern, ORDER, type PatternId } from "../../src/lib/email/pattern.ts";

/**
 * Measures how well the address patterns predict REAL addresses. The repository ships no real
 * addresses (storing people's emails would be wrong), so this runs on a file you provide.
 * Pure functions, unit-tested with fictional data.
 */
export type Row = { name: string; address: string };

export type Report = {
  rows: number;
  /** Addresses whose pattern is not one of the seven we generate (nicknames, initials, etc.). */
  unmatched: number;
  byPattern: Partial<Record<PatternId, number>>;
  /** Using the default order. Of the rows we can explain: how often the true pattern is first / in the top 3. */
  defaultTop1: number;
  defaultTop3: number;
  /** Predicting one person's pattern from a colleague's address at the same domain (leave one out). */
  learned: { tested: number; top1: number };
};

const rate = (hits: number, n: number) => (n === 0 ? 0 : hits / n);

export function evaluate(rows: Row[]): Report {
  const known = rows.flatMap((r) => {
    const hit = inferPattern(r.name, r.address);
    return hit ? [{ ...r, pattern: hit.pattern, domain: hit.domain }] : [];
  });
  const byPattern: Report["byPattern"] = {};
  for (const k of known) byPattern[k.pattern] = (byPattern[k.pattern] ?? 0) + 1;

  const rank = (p: PatternId) => ORDER.indexOf(p) + 1;

  // Leave one out: for each person, learn from the others at the same domain.
  let tested = 0;
  let correct = 0;
  for (const k of known) {
    const others = known.filter((o) => o !== k && o.domain === k.domain);
    if (!others.length) continue;
    const votes = new Map<PatternId, number>();
    for (const o of others) votes.set(o.pattern, (votes.get(o.pattern) ?? 0) + 1);
    const predicted = [...votes].sort((a, b) => b[1] - a[1] || rank(a[0]) - rank(b[0]))[0][0];
    tested++;
    if (predicted === k.pattern) correct++;
  }

  return {
    rows: rows.length,
    unmatched: rows.length - known.length,
    byPattern,
    defaultTop1: rate(known.filter((k) => rank(k.pattern) === 1).length, known.length),
    defaultTop3: rate(known.filter((k) => rank(k.pattern) <= 3).length, known.length),
    learned: { tested, top1: rate(correct, tested) },
  };
}

/** Minimal CSV: a header row containing `name` and `address` columns. Quotes are supported. */
export function parseCsv(text: string): Row[] {
  const split = (line: string) => [...line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => (m[2] ?? m[1]).trim()).slice(0, -1);
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const header = split(lines[0] ?? "").map((h) => h.toLowerCase());
  const nameAt = header.indexOf("name");
  const addrAt = header.indexOf("address");
  if (nameAt === -1 || addrAt === -1) throw new Error('The CSV needs a header row with "name" and "address" columns');
  return lines.slice(1).map(split).filter((c) => c[nameAt] && c[addrAt]).map((c) => ({ name: c[nameAt], address: c[addrAt] }));
}
