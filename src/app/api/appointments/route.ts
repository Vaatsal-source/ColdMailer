import { and, count, eq } from "drizzle-orm";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { getPerson } from "@/lib/data";
import { limited, RULES } from "@/lib/rate-limit";

const bad = (error: string, status = 400) => Response.json({ error }, { status });
const MAX_PER_USER = 200;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) || null : null);

/** Add an appointment (a call or interview the user arranged), optionally tied to a founder. */
export async function POST(req: Request) {
  await connection();
  const { data } = await auth.getSession();
  const user = data?.user;
  if (!user) return bad("Unauthorized", 401);
  const slowDown = await limited(req, RULES.draftSave, user.id);
  if (slowDown) return slowDown;

  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const title = text(b?.title, 120);
  const startsAt = typeof b?.startsAt === "string" ? new Date(b.startsAt) : null;
  const durationMin = typeof b?.durationMin === "number" ? Math.round(b.durationMin) : 30;
  if (!title) return bad("Give the appointment a title");
  if (!startsAt || Number.isNaN(startsAt.getTime())) return bad("Choose a valid date and time");
  if (startsAt.getFullYear() < 2020 || startsAt.getFullYear() > 2100) return bad("Choose a realistic date");
  if (durationMin < 5 || durationMin > 480) return bad("Duration must be between 5 minutes and 8 hours");

  let personId: string | null = null;
  if (typeof b?.personId === "string" && b.personId) {
    if (!(await getPerson(b.personId))) return bad("Unknown founder", 404);
    personId = b.personId;
  }

  const [{ n }] = await db.select({ n: count() }).from(schema.appointments).where(eq(schema.appointments.userId, user.id));
  if (n >= MAX_PER_USER) return bad(`You can keep up to ${MAX_PER_USER} appointments. Delete some first.`, 409);

  const [row] = await db
    .insert(schema.appointments)
    .values({ userId: user.id, personId, title, startsAt, durationMin, location: text(b?.location, 200), notes: text(b?.notes, 1000) })
    .returning({ id: schema.appointments.id });
  return Response.json({ ok: true, id: row.id });
}

export async function DELETE(req: Request) {
  await connection();
  const { data } = await auth.getSession();
  const user = data?.user;
  if (!user) return bad("Unauthorized", 401);
  const slowDown = await limited(req, RULES.draftSave, user.id);
  if (slowDown) return slowDown;

  const b = (await req.json().catch(() => null)) as { id?: unknown } | null;
  if (typeof b?.id !== "string") return bad("id is required");
  const gone = await db
    .delete(schema.appointments)
    .where(and(eq(schema.appointments.id, b.id), eq(schema.appointments.userId, user.id)))
    .returning({ id: schema.appointments.id });
  if (!gone.length) return bad("Not found", 404);
  return Response.json({ ok: true });
}
