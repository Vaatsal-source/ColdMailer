import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/**
 * Fixed-window rate limiting backed by Postgres. Serverless functions share no
 * memory, so counters live in the database. One atomic upsert both counts the
 * request and starts a new window when the old one has expired.
 */

export type Rule = { name: string; limit: number; windowSeconds: number };

export const RULES = {
  cvParse: { name: "cv-parse", limit: 10, windowSeconds: 3600 }, // CPU-heavy
  profileSave: { name: "profile-save", limit: 30, windowSeconds: 3600 }, // runs the embedding model
  draftSave: { name: "draft-save", limit: 120, windowSeconds: 3600 },
  send: { name: "send", limit: 20, windowSeconds: 3600 }, // calls a mail provider
  gmailConnect: { name: "gmail-connect", limit: 20, windowSeconds: 3600 },
  authAttempt: { name: "auth", limit: 20, windowSeconds: 600 }, // per IP: sign-up / sign-in guessing
} satisfies Record<string, Rule>;

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

type Result = { ok: boolean; count: number; retryAfter: number };

export async function hit(key: string, limit: number, windowSeconds: number): Promise<Result> {
  const res = await db.execute(sql`
    insert into rate_limits (key, window_start, count) values (${key}, now(), 1)
    on conflict (key) do update set
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}::int) then now() else rate_limits.window_start end,
      count        = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}::int) then 1 else rate_limits.count + 1 end
    returning count,
      greatest(1, ceil(extract(epoch from (window_start + make_interval(secs => ${windowSeconds}::int) - now()))))::int as retry_after`);
  const row = res.rows[0] as { count: number; retry_after: number };
  return { ok: row.count <= limit, count: row.count, retryAfter: row.retry_after };
}

/**
 * Returns a 429 response when the caller is over the limit, otherwise null.
 * Keyed by user id when signed in, by IP otherwise. If the limiter itself fails
 * it lets the request through: a counting hiccup should not take the app down.
 */
export async function limited(req: Request, rule: Rule, userId?: string | null): Promise<Response | null> {
  try {
    const key = `${rule.name}:${userId ?? `ip:${clientIp(req)}`}`;
    const r = await hit(key, rule.limit, rule.windowSeconds);
    if (r.ok) return null;
    return Response.json(
      { error: "Too many requests. Please wait a bit and try again." },
      { status: 429, headers: { "Retry-After": String(r.retryAfter) } },
    );
  } catch (err) {
    console.error("[rate-limit] failing open:", err);
    return null;
  }
}
