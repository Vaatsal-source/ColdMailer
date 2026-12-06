import { eq, sql } from "drizzle-orm";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { decrypt } from "@/lib/crypto";
import { db, schema } from "@/lib/db";
import { revoke } from "@/lib/mail/google";

/**
 * Delete everything we hold about the signed-in user: profile, drafts, matches, outreach,
 * the Gmail connection (revoked at Google first) and the sign-in account itself.
 */
export async function DELETE() {
  await connection();
  const { data } = await auth.getSession();
  const uid = data?.user?.id;
  if (!uid) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const [conn] = await db.select().from(schema.gmailConnections).where(eq(schema.gmailConnections.userId, uid));
  if (conn) await revoke(decrypt(conn.refreshTokenEnc, process.env.NEON_AUTH_COOKIE_SECRET!)).catch(() => undefined);

  await db.transaction(async (tx) => {
    await tx.delete(schema.outreach).where(eq(schema.outreach.userId, uid));
    await tx.delete(schema.appointments).where(eq(schema.appointments.userId, uid));
    await tx.delete(schema.emails).where(eq(schema.emails.userId, uid));
    await tx.delete(schema.matches).where(eq(schema.matches.userId, uid));
    await tx.delete(schema.profiles).where(eq(schema.profiles.userId, uid));
    await tx.delete(schema.gmailConnections).where(eq(schema.gmailConnections.userId, uid));
    await tx.execute(sql`delete from neon_auth."user" where id = ${uid}`);
  });
  return Response.json({ ok: true });
}
