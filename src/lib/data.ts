import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import type { ProfileFacts } from "@/lib/db/schema";
import { rankCatalog, scoreRow, type Ranked } from "@/lib/match/score";

const { profiles, people, startups, emails, outreach } = schema;

export const EMPTY_FACTS: ProfileFacts = { education: [], companies: [], skills: [], interests: [] };

/**
 * The signed-in user. React's cache() makes this run once per request, so the layout and the
 * page that both call it share one session lookup instead of paying for two.
 */
export const requireUser = cache(async () => {
  await connection(); // session reads are request-time only
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");
  return session.user;
});

export async function getProfile(userId: string) {
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId));
  return row ?? null;
}

type Profile = { facts: ProfileFacts; embedding: number[] | null } | null;

// ── The founder catalog ──────────────────────────────────────────────────────────
// 51 founders and their startups never change between deploys, yet each ranking view used to
// download them all (about 250 kB, mostly embeddings) from the database. They are now held in
// memory per server instance and refreshed every few minutes.

export type CatalogEntry = { p: typeof people.$inferSelect; s: typeof startups.$inferSelect };
type Catalog = { rows: CatalogEntry[]; byId: Map<string, CatalogEntry> };

const CATALOG_TTL_MS = 10 * 60_000;
const globalForCatalog = globalThis as unknown as { __catalog?: { at: number; data: Promise<Catalog> } };

export function loadCatalog(): Promise<Catalog> {
  const hit = globalForCatalog.__catalog;
  if (hit && Date.now() - hit.at < CATALOG_TTL_MS) return hit.data;

  const data = db
    .select({ p: people, s: startups })
    .from(people)
    .innerJoin(startups, eq(people.startupId, startups.id))
    .then((rows): Catalog => ({ rows, byId: new Map(rows.map((r) => [r.p.id, r])) }));
  globalForCatalog.__catalog = { at: Date.now(), data };
  // Never cache a failure: the next request should try the database again.
  data.catch(() => {
    if (globalForCatalog.__catalog?.data === data) globalForCatalog.__catalog = undefined;
  });
  return data;
}

export type RankedPerson = Ranked;

/**
 * Scores every founder against the user's confirmed facts. This is computed on the fly (it is
 * microseconds of arithmetic) and never written back: the page used to rewrite 51 rows on
 * every single view for data that nothing reads from the database.
 */
export async function rankPeople(profile: Profile): Promise<RankedPerson[]> {
  const { rows } = await loadCatalog();
  return rankCatalog(rows, profile?.facts ?? EMPTY_FACTS, profile?.embedding ?? null);
}

/** Every employer named in the catalog (startups and founders' past companies), for the draft claim check. */
export async function knownCompanyNames(): Promise<string[]> {
  const { rows } = await loadCatalog();
  return [...new Set(rows.flatMap(({ p, s }) => [s.name, ...p.pastCompanies]))];
}

export async function getPerson(personId: string) {
  return (await loadCatalog()).byId.get(personId) ?? null;
}

/** Score and reasons for one founder, computed from the catalog entry already in hand. */
export function matchFor(profile: Profile, entry: CatalogEntry): { score: number; reasons: Ranked["reasons"] } {
  const { score, reasons } = scoreRow(entry, profile?.facts ?? EMPTY_FACTS, profile?.embedding ?? null);
  return { score, reasons };
}

export async function getDraft(userId: string, personId: string) {
  const [row] = await db.select().from(emails).where(and(eq(emails.userId, userId), eq(emails.personId, personId)));
  return row ?? null;
}

export async function getOutreach(userId: string) {
  return db
    .select({ o: outreach, name: people.name, company: startups.name })
    .from(outreach)
    .innerJoin(people, eq(outreach.personId, people.id))
    .innerJoin(startups, eq(people.startupId, startups.id))
    .where(eq(outreach.userId, userId))
    .orderBy(desc(outreach.updatedAt));
}

export async function getAppointments(userId: string) {
  return db
    .select({ a: schema.appointments, name: people.name })
    .from(schema.appointments)
    .leftJoin(people, eq(schema.appointments.personId, people.id))
    .where(eq(schema.appointments.userId, userId))
    .orderBy(schema.appointments.startsAt);
}
