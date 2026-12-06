/**
 * Applies the founder facts in src/data (education, past employers, provenance) to the database
 * IN PLACE, matching founders by startup and name. Unlike a re-seed it keeps every founder's id,
 * so users' drafts and outreach history are untouched. Embeddings are rebuilt from the shared text.
 *
 *   npm run db:sync-facts
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { and, eq } from "drizzle-orm";
import pg from "pg";
import { PROVENANCE, VERIFIED_AT } from "../src/data/provenance.ts";
import { SOURCE, STARTUPS } from "../src/data/startups.ts";
import { embed } from "../src/lib/ai/embed.ts";
import { personToText } from "../src/lib/match/text.ts";
import { people, startups } from "../src/lib/db/schema.ts";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED, max: 1 });
const db = drizzle(pool, { casing: "snake_case" });

await db.update(startups).set({ source: SOURCE });
let updated = 0;
for (const s of STARTUPS) {
  const [row] = await db.select({ id: startups.id }).from(startups).where(eq(startups.slug, s.slug));
  if (!row) {
    console.log(`  skipped ${s.name}: not in the database (run the seed first)`);
    continue;
  }
  for (const f of s.founders) {
    const facts = [...(f.education ?? []), ...(f.pastCompanies ?? [])];
    const provenance = Object.fromEntries(facts.map((fact) => [fact, { sources: PROVENANCE[f.name]?.[fact] ?? [], verifiedAt: VERIFIED_AT }]));
    const r = await db
      .update(people)
      .set({ education: f.education ?? [], pastCompanies: f.pastCompanies ?? [], provenance, embedding: await embed(personToText(s, f)) })
      .where(and(eq(people.startupId, row.id), eq(people.name, f.name)))
      .returning({ id: people.id });
    updated += r.length;
  }
}
console.log(`synced ${updated} founders`);
await pool.end();
