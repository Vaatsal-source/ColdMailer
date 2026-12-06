/**
 * Ranking-quality evaluation. Ranks the real catalog for each synthetic profile and scores the
 * top 5 against hand-graded relevance with nDCG@5 (1.00 means the ideal order).
 *
 *   npm run eval:ranking                     overlap score only (offline, deterministic: used in CI)
 *   npm run eval:ranking -- --semantic       the production blend: overlap + MiniLM similarity
 *   npm run eval:ranking -- --min=0.80       exit 1 if mean nDCG falls below the floor
 *   npm run eval:ranking -- --semantic --sweep   compare semantic weights
 *   npm run eval:ranking -- --verbose        show each profile's top results
 *
 * --semantic downloads the model on first use (about 23 MB) and takes a few seconds.
 */
import { STARTUPS } from "../../src/data/startups.ts";
import { rankCatalog, SEMANTIC_WEIGHT, type CatalogRow } from "../../src/lib/match/score.ts";
import { personToText } from "../../src/lib/match/text.ts";
import { profileToText } from "../../src/lib/profile/extract.ts";
import { PROFILES } from "./profiles.ts";

const args = process.argv.slice(2);
const semantic = args.includes("--semantic");
const verbose = args.includes("--verbose");
const sweep = args.includes("--sweep");
const weightArg = args.find((a) => a.startsWith("--sem-weight="))?.split("=")[1];
const floor = Number(args.find((a) => a.startsWith("--min="))?.split("=")[1] ?? "");

const embed = semantic ? (await import("../../src/lib/ai/embed.ts")).embed : null;

// The catalog exactly as the seed script builds it.
const catalog: CatalogRow[] = [];
for (const s of STARTUPS) {
  for (const f of s.founders) {
    catalog.push({
      p: {
        id: `${s.slug}:${f.name}`,
        name: f.name,
        role: f.role,
        education: f.education ?? [],
        pastCompanies: f.pastCompanies ?? [],
        interests: [s.sector],
        embedding: embed ? await embed(personToText(s, f)) : null,
      },
      s: { name: s.name, domain: s.domain, sector: s.sector, city: s.city, tags: s.tags, mxOk: true },
    });
  }
}

type Row = { id: string; ndcg: number; greatInTop: number; greatCount: number; needsData: boolean; top: string[]; firstGreat: number | null };

/** Discounted cumulative gain with grades great = 2 (gain 3) and good = 1 (gain 1). */
const gain = (grade: number) => 2 ** grade - 1;
const dcg = (grades: number[]) => grades.reduce((sum, g, i) => sum + gain(g) / Math.log2(i + 2), 0);

const userVecs = new Map<string, number[] | null>();
for (const prof of PROFILES) userVecs.set(prof.id, embed ? await embed(profileToText(prof.facts)) : null);

function evaluate(weight: number): Row[] {
const rows: Row[] = [];
for (const prof of PROFILES) {
  const ranked = rankCatalog(catalog, prof.facts, userVecs.get(prof.id) ?? null, weight);
  const great = new Set(prof.great);
  const good = new Set(prof.good ?? []);
  const grade = (name: string) => (great.has(name) ? 2 : good.has(name) ? 1 : 0);
  const K = 5;
  const top = ranked.slice(0, K);
  const ideal = [...prof.great.map(() => 2), ...(prof.good ?? []).map(() => 1)].sort((a, b) => b - a).slice(0, K);
  const first = ranked.findIndex((r) => great.has(r.name));
  rows.push({
    id: prof.id,
    ndcg: dcg(top.map((r) => grade(r.name))) / dcg(ideal),
    greatInTop: top.filter((r) => great.has(r.name)).length,
    greatCount: Math.min(K, prof.great.length),
    needsData: Boolean(prof.needsData),
    firstGreat: first === -1 ? null : first + 1,
    top: top.map((r) => `${r.name} (${r.score})${great.has(r.name) ? " *" : good.has(r.name) ? " +" : ""}`),
  });
}
return rows;
}

const weight = weightArg === undefined ? SEMANTIC_WEIGHT : Number(weightArg);
const rows = evaluate(weight);

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const pct = (x: number) => (x * 100).toFixed(0).padStart(3) + "%";
const all = mean(rows.map((r) => r.ndcg));
const stable = mean(rows.filter((r) => !r.needsData).map((r) => r.ndcg));
const data = rows.filter((r) => r.needsData);

console.log(`\nRanking quality: ${rows.length} profiles, ${catalog.length} founders, scoring = ${semantic ? "overlap + semantic (production)" : "overlap only"}`);
console.log("nDCG@5 uses grades great=* and good=+ from the rubric in evals/ranking/profiles.ts\n");
console.log("profile               nDCG@5  great in top 5   first great at");
for (const r of rows) {
  console.log(`${r.id.padEnd(21)} ${pct(r.ndcg)}     ${r.greatInTop} of ${r.greatCount}             ${String(r.firstGreat ?? "-").padStart(2)}${r.needsData ? "   (needs richer data)" : ""}`);
  if (verbose || r.ndcg < 0.999) console.log(`      top 5: ${r.top.join(", ")}`);
}
console.log(`\nmean nDCG@5, all profiles:                    ${pct(all)}`);
console.log(`mean nDCG@5, profiles needing no new data:    ${pct(stable)}`);
if (data.length) console.log(`mean nDCG@5, profiles needing richer data:    ${pct(mean(data.map((r) => r.ndcg)))}`);
console.log("");

if (sweep && semantic) {
  console.log("semantic weight sweep (mean nDCG@5):");
  for (const w of [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.35, 0.5]) {
    const r = evaluate(w);
    console.log(`  weight ${w.toFixed(2)}   all profiles ${pct(mean(r.map((x) => x.ndcg)))}   no-new-data ${pct(mean(r.filter((x) => !x.needsData).map((x) => x.ndcg)))}   needs-data ${pct(mean(r.filter((x) => x.needsData).map((x) => x.ndcg)))}${w === SEMANTIC_WEIGHT ? "   <- current" : ""}`);
  }
  console.log("");
}

if (Number.isFinite(floor) && all < floor) {
  console.error(`FAIL: mean nDCG ${(all * 100).toFixed(1)}% is below the floor of ${(floor * 100).toFixed(1)}%`);
  process.exit(1);
}
