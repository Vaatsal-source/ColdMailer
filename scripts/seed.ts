/**
 * Seeds startups + founders, embeds each person with MiniLM and records
 * whether each startup's domain accepts mail (MX lookup).
 *   node --env-file=.env.local scripts/seed.ts
 * Re-runnable: it upserts startups and rebuilds their people.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import pg from "pg";
import { SOURCE, STARTUPS } from "../src/data/startups.ts";
import { embed } from "../src/lib/ai/embed.ts";
import { lookupMx, pooled } from "../src/lib/email/find.ts";
import { people, startups } from "../src/lib/db/schema.ts";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED, max: 2 });
const db = drizzle(pool, { casing: "snake_case" });

console.log(`MX lookups for ${STARTUPS.length} domains (8 in parallel)…`);
const t0 = Date.now();
const mx = await pooled(STARTUPS, 8, (s) => lookupMx(s.domain));
console.log(`  done in ${Date.now() - t0} ms; ok=${mx.filter((m) => m.ok).length}/${mx.length}`);

let peopleCount = 0;
for (const [i, s] of STARTUPS.entries()) {
  const m = mx[i];
  const values = {
    name: s.name, slug: s.slug, website: `https://${s.domain}`, domain: s.domain, sector: s.sector, city: s.city,
    stage: s.stage, description: s.description, whyWorkHere: s.whyWorkHere, tags: s.tags, source: SOURCE,
    mxOk: m.ok, mxHosts: m.hosts, mxCheckedAt: new Date(),
  };
  const [row] = await db.insert(startups).values(values).onConflictDoUpdate({ target: startups.slug, set: values }).returning({ id: startups.id });

  await db.delete(people).where(eq(people.startupId, row.id));
  for (const f of s.founders) {
    const text = [
      `${f.name}, ${f.role} of ${s.name}, a ${s.sector} startup in ${s.city}.`,
      s.description,
      `Focus: ${s.tags.join(", ")}.`,
      f.education?.length ? `Studied at ${f.education.join(", ")}.` : "",
      f.pastCompanies?.length ? `Previously at ${f.pastCompanies.join(", ")}.` : "",
    ].filter(Boolean).join(" ");

    await db.insert(people).values({
      startupId: row.id, name: f.name, role: f.role, bio: s.description,
      education: f.education ?? [], pastCompanies: f.pastCompanies ?? [], skills: [], interests: [s.sector],
      sourceUrl: `https://${s.domain}`, embedding: await embed(text),
    });
    peopleCount++;
  }
  console.log(`  ${s.name.padEnd(20)} mx=${m.ok ? "ok " : "NO "} ${String(m.ms).padStart(4)}ms ${m.hosts[0] ?? m.note ?? ""}`);
}

console.log(`\nSeeded ${STARTUPS.length} startups, ${peopleCount} people.`);
await pool.end();
