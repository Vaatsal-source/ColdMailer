import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { cosine } from "@/lib/ai/embed-math";
import { db, schema } from "@/lib/db";
import type { MatchReason, ProfileFacts } from "@/lib/db/schema";
import { finalScore, overlapScore } from "@/lib/match/score";

const { profiles, people, startups, matches, emails, outreach } = schema;

export const EMPTY_FACTS: ProfileFacts = { education: [], companies: [], skills: [], interests: [] };

export async function requireUser() {
  await connection(); // session reads are request-time only
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");
  return session.user;
}

export async function getProfile(userId: string) {
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId));
  return row ?? null;
}

export type RankedPerson = {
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

/**
 * Scores every founder against the user's confirmed facts, persists the result
 * (so outreach rows and emails can reference it) and returns the ranking.
 */
export async function rankPeople(userId: string): Promise<RankedPerson[]> {
  const profile = await getProfile(userId);
  const facts = profile?.facts ?? EMPTY_FACTS;
  const userVec = profile?.embedding ?? null;

  const rows = await db.select({ p: people, s: startups }).from(people).innerJoin(startups, eq(people.startupId, startups.id));

  const ranked = rows.map(({ p, s }): RankedPerson => {
    const { overlap, reasons } = overlapScore(facts, {
      education: p.education,
      pastCompanies: p.pastCompanies,
      interests: p.interests,
      tags: s.tags,
      sector: s.sector,
    });
    const cos = userVec && p.embedding ? cosine(userVec, p.embedding) : null;
    return {
      id: p.id, name: p.name, role: p.role, company: s.name, domain: s.domain, sector: s.sector, city: s.city,
      score: finalScore(overlap, cos), overlap, reasons, mxOk: s.mxOk,
    };
  });

  ranked.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  if (ranked.length) {
    await db
      .insert(matches)
      .values(ranked.map((r) => ({ userId, personId: r.id, score: r.score, reasons: r.reasons })))
      .onConflictDoUpdate({
        target: [matches.userId, matches.personId],
        set: { score: sql`excluded.score`, reasons: sql`excluded.reasons`, createdAt: sql`now()` },
      });
  }
  return ranked;
}

export async function getPerson(personId: string) {
  const [row] = await db.select({ p: people, s: startups }).from(people).innerJoin(startups, eq(people.startupId, startups.id)).where(eq(people.id, personId));
  return row ?? null;
}

export async function getMatch(userId: string, personId: string) {
  const [row] = await db.select().from(matches).where(and(eq(matches.userId, userId), eq(matches.personId, personId)));
  return row ?? null;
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
