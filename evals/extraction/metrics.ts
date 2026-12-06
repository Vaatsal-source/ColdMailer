/**
 * Scoring for the CV-extraction evaluation. Pure functions, unit-tested in tests/.
 * Facts are compared as sets, ignoring case and legal suffixes ("Acme Pvt. Ltd." = "Acme").
 */

export const FIELDS = ["education", "companies", "skills", "interests"] as const;
export type Field = (typeof FIELDS)[number];
export type Facts = Record<Field, string[]>;

const LEGAL_SUFFIX = /\b(pvt|private|ltd|limited|inc|llp|corp|corporation)\b\.?/g;

export function normalise(value: string): string {
  return value.toLowerCase().replace(LEGAL_SUFFIX, " ").replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
}

export type Counts = { tp: number; fp: number; fn: number };
export type FieldResult = Counts & { falsePositives: string[]; falseNegatives: string[] };

/** Compare what was extracted with what a person would say is correct. */
export function compareSets(expected: string[], actual: string[]): FieldResult {
  const want = new Map(expected.map((e) => [normalise(e), e]));
  const got = new Map(actual.map((a) => [normalise(a), a]));
  const falseNegatives = [...want].filter(([k]) => !got.has(k)).map(([, v]) => v);
  const falsePositives = [...got].filter(([k]) => !want.has(k)).map(([, v]) => v);
  return { tp: want.size - falseNegatives.length, fp: falsePositives.length, fn: falseNegatives.length, falsePositives, falseNegatives };
}

export function prf({ tp, fp, fn }: Counts) {
  // With nothing expected and nothing extracted, that is a perfect result, not a zero.
  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return { precision, recall, f1 };
}

export const sum = (parts: Counts[]): Counts => parts.reduce((a, b) => ({ tp: a.tp + b.tp, fp: a.fp + b.fp, fn: a.fn + b.fn }), { tp: 0, fp: 0, fn: 0 });

export type CaseResult = { id: string; note: string; fields: Record<Field, FieldResult> };

export function scoreCase(id: string, note: string, expected: Facts, actual: Facts): CaseResult {
  const fields = Object.fromEntries(FIELDS.map((f) => [f, compareSets(expected[f], actual[f])])) as Record<Field, FieldResult>;
  return { id, note, fields };
}

/** Micro-averaged scores per field and overall, over all cases. */
export function summarise(results: CaseResult[]) {
  const perField = Object.fromEntries(FIELDS.map((f) => [f, { ...sum(results.map((r) => r.fields[f])), ...prf(sum(results.map((r) => r.fields[f]))) }])) as Record<Field, Counts & ReturnType<typeof prf>>;
  const overallCounts = sum(FIELDS.map((f) => perField[f]));
  const macroF1 = FIELDS.reduce((acc, f) => acc + perField[f].f1, 0) / FIELDS.length;
  return { perField, overall: { ...overallCounts, ...prf(overallCounts) }, macroF1 };
}
