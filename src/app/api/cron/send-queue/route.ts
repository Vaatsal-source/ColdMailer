import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { processQueue } from "@/lib/mail/send";

/**
 * Drains due and retrying jobs. Call it on a schedule (e.g. Vercel Cron, which sends
 * `Authorization: Bearer $CRON_SECRET`). Refuses to run when CRON_SECRET is unset.
 */
export async function GET(req: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });

  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const results = await processQueue({ limit: 25 });
  // Housekeeping: drop rate-limit counters whose window ended long ago.
  await db.execute(sql`delete from rate_limits where window_start < now() - interval '1 day'`);
  return Response.json({ processed: results.length, results });
}
