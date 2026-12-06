import { auth } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { connection } from "next/server";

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
