import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { limited, RULES } from "@/lib/rate-limit";

const bad = (error: string, status = 400) => Response.json({ error }, { status });
const isStr = (v: unknown, max: number): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max;

/** Save (or update) the user's draft for one person. */
export async function POST(req: Request) {
  await connection();
  const { data } = await auth.getSession();
  const userId = data?.user?.id;
  if (!userId) return bad("Unauthorized", 401);
  const slowDown = await limited(req, RULES.draftSave, userId);
  if (slowDown) return slowDown;

  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || !isStr(b.personId, 64) || !isStr(b.subject, 200) || !isStr(b.body, 5000) || !isStr(b.template, 40)) {
    return bad("personId, template, subject and body are required");
  }
  const factsUsed = Array.isArray(b.factsUsed) ? b.factsUsed.filter((x): x is string => typeof x === "string").slice(0, 20) : [];

  const values = { userId, personId: b.personId, template: b.template, subject: b.subject, body: b.body, factsUsed };
  const [row] = await db
    .insert(schema.emails)
    .values(values)
    .onConflictDoUpdate({ target: [schema.emails.userId, schema.emails.personId], set: { ...values, updatedAt: new Date() } })
    .returning({ id: schema.emails.id });

  return Response.json({ ok: true, id: row.id });
}
