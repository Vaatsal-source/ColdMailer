import { and, eq, inArray } from "drizzle-orm";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { limited, RULES } from "@/lib/rate-limit";
import { processQueue } from "@/lib/mail/send";
import { createTimer } from "@/lib/timing";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

/**
 * Queue a TEST send of a saved draft.
 *
 * Safety guard: this endpoint accepts no recipient. A queued send is always
 * addressed to the signed-in user's own email, so it cannot reach a founder.
 */
export async function POST(req: Request) {
  await connection();
  const t = createTimer();
  const { data } = await t.time("session", () => auth.getSession());
  const user = data?.user;
  if (!user) return bad("Unauthorized", 401);
  const slowDown = await t.time("ratelimit", () => limited(req, RULES.send, user.id));
  if (slowDown) return slowDown;

  const b = (await req.json().catch(() => null)) as { personId?: unknown } | null;
  if (typeof b?.personId !== "string") return bad("personId is required");
  const personId = b.personId;

  const [[draft], [existing]] = await t.time("lookup", () => Promise.all([
    db
      .select({ id: schema.emails.id })
      .from(schema.emails)
      .where(and(eq(schema.emails.userId, user.id), eq(schema.emails.personId, personId))),
    db
      .select({ id: schema.outreach.id })
      .from(schema.outreach)
      .where(and(eq(schema.outreach.userId, user.id), eq(schema.outreach.personId, personId))),
  ]));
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

  const id = await t.time("queue", async () =>
    existing
      ? (await db.update(schema.outreach).set(values).where(eq(schema.outreach.id, existing.id)), existing.id)
      : (await db.insert(schema.outreach).values({ userId: user.id, personId, ...values }).returning({ id: schema.outreach.id }))[0].id,
  );

  // Send right away so the user sees the result. The cron route is the safety net for retries.
  const done = (await t.time("send", () => processQueue({ userId: user.id, limit: 5 }))).find((r) => r.id === id);
  return t.stamp(Response.json({ ok: true, id, status: done?.status ?? "queued", previewUrl: done?.previewUrl ?? null, transport: done?.transport ?? null }));
}

const TRACKED = ["sent", "opened", "replied", "bounced"] as const;

/**
 * Record what happened after a send. Real sends are switched off during the assignment and
 * Gmail's read access is a restricted scope, so these outcomes are entered by the user.
 * Only rows that were actually sent can be moved between these states.
 */
export async function PATCH(req: Request) {
  await connection();
  const { data } = await auth.getSession();
  const user = data?.user;
  if (!user) return bad("Unauthorized", 401);
  const slowDown = await limited(req, RULES.draftSave, user.id);
  if (slowDown) return slowDown;

  const b = (await req.json().catch(() => null)) as { id?: unknown; status?: unknown; followUpAt?: unknown } | null;

  // Changing the follow-up date: only for emails that were sent and not yet answered.
  if (b?.followUpAt !== undefined) {
    const when = typeof b.followUpAt === "string" ? new Date(b.followUpAt) : null;
    if (typeof b.id !== "string" || !when || Number.isNaN(when.getTime())) return bad("id and a valid followUpAt are required");
    if (when.getFullYear() < 2020 || when.getFullYear() > 2100) return bad("Choose a realistic date");
    const moved = await db
      .update(schema.outreach)
      .set({ followUpAt: when })
      .where(and(eq(schema.outreach.id, b.id), eq(schema.outreach.userId, user.id), inArray(schema.outreach.status, ["sent", "opened"])))
      .returning({ id: schema.outreach.id });
    if (!moved.length) return bad("Only sent emails without a reply have a follow-up", 404);
    return Response.json({ ok: true });
  }

  const status = TRACKED.find((s) => s === b?.status);
  if (typeof b?.id !== "string" || !status) return bad("id and a status of sent, opened, replied or bounced are required");

  const updated = await db
    .update(schema.outreach)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(schema.outreach.id, b.id), eq(schema.outreach.userId, user.id), inArray(schema.outreach.status, [...TRACKED])))
    .returning({ id: schema.outreach.id });
  if (!updated.length) return bad("Only sent emails can be updated", 404);
  return Response.json({ ok: true, status });
}
