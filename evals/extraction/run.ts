/**
 * CV-extraction evaluation. Runs the real extractor over the labelled cases and prints
 * precision, recall and F1 per field, plus every miss.
 *
 *   npm run eval:extract
 *   npm run eval:extract -- --min-f1=0.70     exit 1 if overall F1 falls below the floor (for CI)
 *   npm run eval:extract -- --json            machine-readable output
 *   npm run eval:extract -- --round=3         only one round of cases (1 = original, 2 = tuned on, 3 = held out)
 */
import { extractFacts } from "../../src/lib/profile/extract.ts";
import { CASES } from "./cases.ts";
import { FIELDS, scoreCase, summarise, type Facts } from "./metrics.ts";

const args = process.argv.slice(2);
const floor = Number(args.find((a) => a.startsWith("--min-f1="))?.split("=")[1] ?? "");
const asJson = args.includes("--json");
const round = args.find((a) => a.startsWith("--round="))?.split("=")[1];

const selected = round ? CASES.filter((c) => String(c.round ?? 1) === round) : CASES;
const results = selected.map((c) => {
  const a = extractFacts(c.text);
  const actual: Facts = { education: a.education, companies: a.companies, skills: a.skills, interests: a.interests };
  return scoreCase(c.id, c.note, c.expected, actual);
});
const summary = summarise(results);
const pct = (x: number) => (x * 100).toFixed(0).padStart(3) + "%";

if (asJson) {
  console.log(JSON.stringify({ cases: results.length, summary, misses: results.filter((r) => FIELDS.some((f) => r.fields[f].fp + r.fields[f].fn > 0)) }, null, 2));
} else {
  console.log(`\nCV extraction: ${results.length} labelled cases\n`);
  console.log("field        precision  recall   F1    (tp / fp / fn)");
  for (const f of FIELDS) {
    const s = summary.perField[f];
    console.log(`${f.padEnd(12)} ${pct(s.precision)}       ${pct(s.recall)}    ${pct(s.f1)}   (${s.tp} / ${s.fp} / ${s.fn})`);
  }
  const o = summary.overall;
  console.log(`${"overall".padEnd(12)} ${pct(o.precision)}       ${pct(o.recall)}    ${pct(o.f1)}   (${o.tp} / ${o.fp} / ${o.fn})`);

  const bad = results.filter((r) => FIELDS.some((f) => r.fields[f].fp + r.fields[f].fn > 0));
  console.log(`\n${results.length - bad.length} of ${results.length} cases fully correct. Misses:\n`);
  for (const r of bad) {
    console.log(`  ${r.id}  (${r.note})`);
    for (const f of FIELDS) {
      const x = r.fields[f];
      if (x.falseNegatives.length) console.log(`      ${f}: missed  ${x.falseNegatives.join(", ")}`);
      if (x.falsePositives.length) console.log(`      ${f}: wrongly added  ${x.falsePositives.join(", ")}`);
    }
  }
  console.log("");
}

if (Number.isFinite(floor) && summary.overall.f1 < floor) {
  console.error(`FAIL: overall F1 ${(summary.overall.f1 * 100).toFixed(1)}% is below the floor of ${(floor * 100).toFixed(1)}%`);
  process.exit(1);
}
