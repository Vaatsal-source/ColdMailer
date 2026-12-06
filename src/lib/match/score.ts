import type { MatchReason, ProfileFacts } from "@/lib/db/schema";

export type Candidate = {
  education: string[];
  pastCompanies: string[];
  interests: string[];
  /** Domain topics of the person's startup, e.g. "payments", "LLMs". */
  tags: string[];
  sector: string | null;
};

export type Scored = { overlap: number; reasons: MatchReason[] };

const norm = (s: string) => s.trim().toLowerCase();
const shared = (a: string[], b: string[]) => {
  const set = new Set(b.map(norm));
  return a.filter((x) => set.has(norm(x)));
};
const iitFamily = (s: string) => /^iit\b/i.test(s);

/** What the user's skill labels mean in a startup's domain tags. */
const SKILL_TO_TAG: Record<string, string[]> = {
  APIs: ["apis", "developer tools", "developer apis"],
  Payments: ["payments", "fintech"],
  LLMs: ["llms", "ai", "genai"],
  NLP: ["llms", "indic languages", "voice ai", "ai"],
  "Machine learning": ["ai", "llms", "machine learning"],
  "Computer vision": ["geospatial", "ai", "space"],
  "System design": ["infrastructure", "scale", "apis"],
  "Data engineering": ["data", "analytics"],
  Android: ["consumer", "mobile"],
  iOS: ["consumer", "mobile"],
};

/**
 * Deterministic overlap score out of 100. Every point maps to a literal shared
 * fact, and that fact is returned as the reason. This is what keeps drafted
 * emails honest: reasons are the only facts a draft may mention.
 */
export function overlapScore(user: ProfileFacts, c: Candidate): Scored {
  const reasons: MatchReason[] = [];
  let score = 0;

  // Same school is the strongest cold-email hook.
  const sameSchool = shared(user.education, c.education);
  if (sameSchool.length) {
    score += 38;
    reasons.push({ label: `${sameSchool[0]} alumnus`, kind: "school" });
  } else if (user.education.some(iitFamily) && c.education.some(iitFamily)) {
    score += 16;
    reasons.push({ label: "Fellow IIT alumnus", kind: "school" });
  }

  const sameCompany = shared(user.companies, c.pastCompanies);
  if (sameCompany.length) {
    score += 30;
    reasons.push({ label: `Both worked at ${sameCompany[0]}`, kind: "company" });
  }

  const sharedInterests = shared(user.interests, [...c.interests, ...(c.sector ? [c.sector] : [])]);
  if (sharedInterests.length) {
    score += Math.min(24, 14 + 5 * (sharedInterests.length - 1));
    reasons.push({ label: `${sharedInterests[0]} interest`, kind: "interest" });
  }

  const tags = c.tags.map(norm);
  const skillHit = user.skills.find((s) => (SKILL_TO_TAG[s] ?? [norm(s)]).some((t) => tags.includes(t)));
  if (skillHit) {
    score += 12;
    reasons.push({ label: `${skillHit} fits their domain`, kind: "skill" });
  }

  return { overlap: Math.min(100, score), reasons };
}

/**
 * Final rank score: 65% overlap, 35% semantic similarity. MiniLM cosine between
 * short texts sits roughly in 0.05–0.55, so it is rescaled to 0–1 first.
 * Semantic similarity only orders people; it never creates a "reason".
 */
export function finalScore(overlap: number, cosine: number | null): number {
  if (cosine === null) return Math.round(overlap); // embeddings unavailable: overlap only
  const sem = Math.min(1, Math.max(0, (cosine - 0.05) / 0.5));
  return Math.round(0.65 * overlap + 0.35 * sem * 100);
}

// ── Ranking over the founder catalog ────────────────────────────────────────────
// Pure functions with structural types, so the data layer can pass its database rows in
// directly and the logic stays unit-testable without a database.

export type CatalogRow = {
  p: { id: string; name: string; role: string; education: string[]; pastCompanies: string[]; interests: string[]; embedding: number[] | null };
  s: { name: string; domain: string | null; sector: string | null; city: string | null; tags: string[]; mxOk: boolean | null };
};

export type Ranked = {
  id: string;
  name: string;
  role: string;
  company: string;
  domain: string | null;
  sector: string | null;
  city: string | null;
  score: number;
  overlap: number;
  reasons: MatchReason[];
  mxOk: boolean | null;
};

/** Unit-length vectors (MiniLM output is normalised), so cosine similarity is a dot product. */
const dot = (a: number[], b: number[]) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
};

export function scoreRow({ p, s }: CatalogRow, facts: ProfileFacts, userVec: number[] | null): Ranked {
  const { overlap, reasons } = overlapScore(facts, {
    education: p.education,
    pastCompanies: p.pastCompanies,
    interests: p.interests,
    tags: s.tags,
    sector: s.sector,
  });
  const cos = userVec && p.embedding ? dot(userVec, p.embedding) : null;
  return {
    id: p.id, name: p.name, role: p.role, company: s.name, domain: s.domain, sector: s.sector, city: s.city,
    score: finalScore(overlap, cos), overlap, reasons, mxOk: s.mxOk,
  };
}

/** Score every founder and order best first; ties fall back to name so the order is stable. */
export function rankCatalog(rows: CatalogRow[], facts: ProfileFacts, userVec: number[] | null): Ranked[] {
  return rows.map((r) => scoreRow(r, facts, userVec)).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}
