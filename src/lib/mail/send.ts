import "server-only";
import { eq, sql } from "drizzle-orm";
import nodemailer, { type Transporter } from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import { decrypt } from "@/lib/crypto";
import { db, schema } from "@/lib/db";
import { accessTokenFrom, googleConfigured } from "./google";

const { outreach, emails, people, startups, gmailConnections } = schema;

const MAX_ATTEMPTS = 3;
const STALE_SENDING_MINUTES = 5;
const secret = () => process.env.NEON_AUTH_COOKIE_SECRET!;

/**
 * SAFETY GUARD. The only recipient this module will ever use is the signed-in
 * user's own account address, looked up here from the database. No function in
 * this file accepts a recipient, so no caller (and no request body) can aim a
 * send at a founder.
 */
async function ownAddress(userId: string): Promise<string> {
  const res = await db.execute(sql`select email from neon_auth."user" where id = ${userId}`);
  const email = (res.rows[0] as { email?: string } | undefined)?.email;
  if (!email) throw new Error("No account email found for this user");
  return email;
}

export async function gmailStatus(userId: string) {
  const [row] = await db.select({ address: gmailConnections.gmailAddress, at: gmailConnections.connectedAt }).from(gmailConnections).where(eq(gmailConnections.userId, userId));
  return { configured: googleConfigured(), connected: Boolean(row), address: row?.address ?? null, connectedAt: row?.at ?? null };
}

type Message = { from?: string; to: string; subject: string; text: string };

type GmailConnection = typeof gmailConnections.$inferSelect;

async function viaGmail(conn: GmailConnection | undefined, msg: Message) {
  if (!conn) return null;

  let accessToken: string;
  try {
    accessToken = await accessTokenFrom(decrypt(conn.refreshTokenEnc, secret()));
  } catch (e) {
    throw new GmailAuthError(e instanceof Error ? e.message : "token refresh failed");
  }

  const raw = await new MailComposer({ from: conn.gmailAddress, to: msg.to, subject: msg.subject, text: msg.text }).compile().build();
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: raw.toString("base64url") }),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403) throw new GmailAuthError(json.error?.message ?? `Gmail refused (${res.status})`);
  if (!res.ok) throw new Error(json.error?.message ?? `Gmail error ${res.status}`);
  return { transport: "gmail" as const, previewUrl: null, detail: `Sent from ${conn.gmailAddress} (id ${json.id})` };
}

/**
 * Ethereal is a free fake SMTP inbox: it accepts mail and shows a preview link, delivering nothing.
 * No account or key needed. Creating its throwaway account is a network round trip, so one account
 * is reused for a while instead of being created on every send.
 */
const ETHEREAL_TTL_MS = 30 * 60_000;
let ethereal: { at: number; ready: Promise<{ user: string; transport: Transporter }> } | null = null;

function etherealAccount() {
  if (ethereal && Date.now() - ethereal.at < ETHEREAL_TTL_MS) return ethereal.ready;
  const ready = nodemailer.createTestAccount().then((a) => ({
    user: a.user,
    transport: nodemailer.createTransport({ host: a.smtp.host, port: a.smtp.port, secure: a.smtp.secure, auth: { user: a.user, pass: a.pass } }),
  }));
  ethereal = { at: Date.now(), ready };
  ready.catch(() => {
    if (ethereal?.ready === ready) ethereal = null; // never cache a failure
  });
  return ready;
}

async function viaEthereal(msg: Message, retried = false): Promise<{ transport: "ethereal"; previewUrl: string | null; detail: string }> {
  try {
    const { user, transport } = await etherealAccount();
    const info = await transport.sendMail({ from: `Coldstart <${user}>`, to: msg.to, subject: msg.subject, text: msg.text });
    return { transport: "ethereal", previewUrl: nodemailer.getTestMessageUrl(info) || null, detail: "Preview inbox (nothing was delivered)" };
  } catch (err) {
    // The cached account may have expired. Drop it and try once more with a fresh one.
    ethereal = null;
    if (retried) throw err;
    return viaEthereal(msg, true);
  }
}

class GmailAuthError extends Error {}

/** Exponential backoff between retries: 2, 4, 8… minutes. */
export const backoffMinutes = (attempt: number) => 2 ** attempt;

type Claimed = { id: string; user_id: string; person_id: string; email_id: string | null; attempts: number };

/**
 * Claim due jobs. FOR UPDATE SKIP LOCKED lets several workers run at once without
 * ever picking the same row twice, and a 'sending' row stuck for 5+ minutes
 * (a crashed worker) is picked up again.
 */
async function claim(limit: number, userId?: string): Promise<Claimed[]> {
  const res = await db.execute(sql`
    update outreach set status = 'sending', attempts = attempts + 1, updated_at = now()
    where id in (
      select id from outreach
      where (
        (status = 'queued' and (scheduled_at is null or scheduled_at <= now()))
        or (status = 'sending' and updated_at < now() - make_interval(mins => ${STALE_SENDING_MINUTES}))
      )
      and (${userId ?? null}::text is null or user_id = ${userId ?? null}::text)
      order by scheduled_at nulls first
      for update skip locked
      limit ${limit}
    )
    returning id, user_id, person_id, email_id, attempts`);
  return res.rows as Claimed[];
}

async function deliver(job: Claimed) {
  try {
    if (!job.email_id) throw new Error("No saved draft for this send");
    const emailId = job.email_id;
    const [[row], to, [conn]] = await Promise.all([
      db
        .select({ subject: emails.subject, body: emails.body, name: people.name, company: startups.name })
        .from(emails)
        .innerJoin(people, eq(people.id, emails.personId))
        .innerJoin(startups, eq(startups.id, people.startupId))
        .where(eq(emails.id, emailId)),
      ownAddress(job.user_id),
      db.select().from(gmailConnections).where(eq(gmailConnections.userId, job.user_id)),
    ]);
    if (!row) throw new Error("Draft not found");
    const msg: Message = {
      to,
      subject: `[Test] ${row.subject}`,
      text: `— Coldstart test send —\nThis was NOT sent to ${row.name} (${row.company}). It is a preview of what you would send them.\n\n${row.body}`,
    };

    const sent = (await viaGmail(conn, msg)) ?? (await viaEthereal(msg));
    await db.update(outreach).set({ status: "sent", sentAt: new Date(), transport: sent.transport, previewUrl: sent.previewUrl, note: `${sent.detail} → ${to}`, updatedAt: new Date() }).where(eq(outreach.id, job.id));
    return { id: job.id, status: "sent" as const, previewUrl: sent.previewUrl, transport: sent.transport };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    const permanent = e instanceof GmailAuthError || job.attempts >= MAX_ATTEMPTS;
    if (permanent) {
      if (e instanceof GmailAuthError) {
        // Tokens expire after 7 days in Google's testing mode, or the user revoked access.
        // The stored token is dead, so remove it; the Outreach page then offers Connect Gmail.
        await db.delete(gmailConnections).where(eq(gmailConnections.userId, job.user_id));
      }
      const note = e instanceof GmailAuthError ? `Gmail access expired or was revoked. Reconnect Gmail on the Outreach page, then send again. (${message})` : `Failed after ${job.attempts} attempts: ${message}`;
      await db.update(outreach).set({ status: "failed", note, updatedAt: new Date() }).where(eq(outreach.id, job.id));
      return { id: job.id, status: "failed" as const, previewUrl: null, transport: null };
    }
    const next = new Date(Date.now() + backoffMinutes(job.attempts) * 60_000);
    await db.update(outreach).set({ status: "queued", scheduledAt: next, note: `Retry ${job.attempts}/${MAX_ATTEMPTS - 1} after error: ${message}`, updatedAt: new Date() }).where(eq(outreach.id, job.id));
    return { id: job.id, status: "queued" as const, previewUrl: null, transport: null };
  }
}

/** Process up to `limit` due jobs, optionally only for one user. Returns what happened to each. */
export async function processQueue({ limit = 10, userId }: { limit?: number; userId?: string } = {}) {
  const jobs = await claim(limit, userId);
  const results = [];
  for (const job of jobs) results.push(await deliver(job));
  return results;
}
