import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { decrypt } from "@/lib/crypto";
import { db, schema } from "@/lib/db";
import { revoke } from "@/lib/mail/google";

/** Disconnect Gmail: revoke the grant at Google, then delete our copy. */
export async function DELETE() {
  await connection();
  const { data } = await auth.getSession();
  if (!data?.user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const [conn] = await db.select().from(schema.gmailConnections).where(eq(schema.gmailConnections.userId, data.user.id));
  if (conn) {
    await revoke(decrypt(conn.refreshTokenEnc, process.env.NEON_AUTH_COOKIE_SECRET!)).catch(() => undefined);
    await db.delete(schema.gmailConnections).where(eq(schema.gmailConnections.userId, data.user.id));
  }
  return Response.json({ ok: true });
}
