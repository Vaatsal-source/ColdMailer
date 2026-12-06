import { auth } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { limited, RULES } from "@/lib/rate-limit";

/** Returns the signed-in user and makes sure they have a profile row. */
export async function GET() {
  await connection(); // request-time only: never prerender a session read
  const { data: session } = await auth.getSession();
  if (!session?.user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const userId = session.user.id;
  await db.insert(schema.profiles).values({ userId }).onConflictDoNothing({ target: schema.profiles.userId });
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));

  return Response.json({
    user: { id: userId, email: session.user.email },
    profile: { id: profile.id, updatedAt: profile.updatedAt },
  });
}

/** Change the name that signs the user's emails. */
export async function PATCH(req: Request) {
  await connection();
  const { data: session } = await auth.getSession();
  if (!session?.user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const slowDown = await limited(req, RULES.draftSave, session.user.id);
  if (slowDown) return slowDown;

  const body = (await req.json().catch(() => null)) as { name?: unknown } | null;
  if (typeof body?.name !== "string") return Response.json({ error: "name is required" }, { status: 400 });
  const displayName = body.name.replace(/\s+/g, " ").trim().slice(0, 60) || null;

  await db
    .insert(schema.profiles)
    .values({ userId: session.user.id, displayName })
    .onConflictDoUpdate({ target: schema.profiles.userId, set: { displayName, updatedAt: new Date() } });
  return Response.json({ ok: true, name: displayName });
}
