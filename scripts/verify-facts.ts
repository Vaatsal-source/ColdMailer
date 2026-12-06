/**
 * Re-checks every founder fact against its recorded sources.
 *
 *   npm run verify:facts
 *
 * For each fact, fetches each source page and checks it still names the founder and states
 * the claim. A fact is "confirmed" if at least one source confirms it; "could not check" if
 * every source was unreachable (many news sites block scripts, which is not evidence either
 * way); and a FAILURE if a page loaded but no source supports the claim. Exits 1 on failure.
 * Be polite: one request per page, three at a time, a clear user agent.
 */
import { PROVENANCE } from "../src/data/provenance.ts";
import { STARTUPS } from "../src/data/startups.ts";
import { checkPage, hostOf, type PageCheck } from "../src/lib/facts/verify.ts";

type Outcome = PageCheck | "unreachable";
const cache = new Map<string, Promise<{ ok: boolean; status: number; text: string }>>();

function load(url: string) {
  let hit = cache.get(url);
  if (!hit) {
    hit = fetch(url, { headers: { "User-Agent": "ColdstartFactCheck/1.0 (+https://github.com/Vaatsal-source/ColdMailer)", Accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(12_000) })
      .then(async (res) => ({ ok: res.ok, status: res.status, text: res.ok ? await res.text() : "" }))
      .catch(() => ({ ok: false, status: 0, text: "" }));
    cache.set(url, hit);
  }
  return hit;
}

const jobs: { founder: string; fact: string; urls: string[] }[] = [];
for (const s of STARTUPS) {
  for (const f of s.founders) {
    for (const fact of [...(f.education ?? []), ...(f.pastCompanies ?? [])]) jobs.push({ founder: f.name, fact, urls: PROVENANCE[f.name]?.[fact] ?? [] });
  }
}

const results: { founder: string; fact: string; verdict: "confirmed" | "could not check" | "FAILED"; detail: string }[] = [];
let next = 0;
await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      const outcomes: { url: string; outcome: Outcome; status: number }[] = [];
      for (const url of job.urls) {
        const page = await load(url);
        outcomes.push({ url, status: page.status, outcome: page.ok ? checkPage(page.text, job.founder, job.fact) : "unreachable" });
      }
      const confirmed = outcomes.find((o) => o.outcome === "confirmed");
      const reachable = outcomes.filter((o) => o.outcome !== "unreachable");
      const verdict = confirmed ? "confirmed" : reachable.length ? "FAILED" : "could not check";
      const detail = confirmed
        ? hostOf(confirmed.url)
        : outcomes.map((o) => `${hostOf(o.url)}: ${o.outcome === "unreachable" ? `HTTP ${o.status || "error"}` : o.outcome}`).join("; ");
      results.push({ founder: job.founder, fact: job.fact, verdict, detail });
    }
  }),
);

results.sort((a, b) => a.founder.localeCompare(b.founder) || a.fact.localeCompare(b.fact));
const count = (v: string) => results.filter((r) => r.verdict === v).length;
console.log(`\nFounder facts re-checked against their sources (${results.length} facts)\n`);
for (const r of results) console.log(`  ${r.verdict.padEnd(15)} ${r.founder.padEnd(22)} ${r.fact.padEnd(20)} ${r.detail}`);
console.log(`\n${count("confirmed")} confirmed, ${count("could not check")} could not be checked (sources blocked or unreachable), ${count("FAILED")} failed.\n`);
if (count("FAILED")) process.exit(1);
