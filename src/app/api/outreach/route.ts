import { and, eq } from "drizzle-orm";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { processQueue } from "@/lib/mail/send";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

/**
 * Queue a TEST send of a saved draft.
 *
 * Safety guard: this endpoint accepts no recipient. A queued send is always
 * addressed to the signed-in user's own email, so it cannot reach a founder.
 */
export async function POST(req: Request) {
  await connection();
  const { data } = await auth.getSession();
  const user = data?.user;
  if (!user) return bad("Unauthorized", 401);

  const b = (await req.json().catch(() => null)) as { personId?: unknown } | null;
  if (typeof b?.personId !== "string") return bad("personId is required");

  const [draft] = await db
    .select({ id: schema.emails.id })
    .from(schema.emails)
    .where(and(eq(schema.emails.userId, user.id), eq(schema.emails.personId, b.personId)));
  if (!draft) return bad("Save a draft before queueing a send", 409);

  const values = {
    status: "queued" as const,
    emailId: draft.id,
    scheduledAt: new Date(),
    attempts: 0,
    transport: null,
    previewUrl: null,
    sentAt: null,
    note: `Test send to your own inbox (${user.email})`,
    updatedAt: new Date(),
  };

  const [existing] = await db
    .select({ id: schema.outreach.id })
    .from(schema.outreach)
    .where(and(eq(schema.outreach.userId, user.id), eq(schema.outreach.personId, b.personId)));

  const id = existing
    ? (await db.update(schema.outreach).set(values).where(eq(schema.outreach.id, existing.id)), existing.id)
    : (await db.insert(schema.outreach).values({ userId: user.id, personId: b.personId, ...values }).returning({ id: schema.outreach.id }))[0].id;

  // Send right away so the user sees the result. The cron route is the safety net for retries.
  const done = (await processQueue({ userId: user.id, limit: 5 })).find((r) => r.id === id);
  return Response.json({ ok: true, id, status: done?.status ?? "queued", previewUrl: done?.previewUrl ?? null, transport: done?.transport ?? null });
}
