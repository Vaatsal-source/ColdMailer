// Standalone (no "@/" imports) so scripts can import it directly.
import dns from "node:dns/promises";
import net from "node:net";

/** Most common founder-address shapes at Indian startups, most likely first. */
const PATTERNS: [string, (f: string, l: string) => string][] = [
  ["first", (f) => f],
  ["first.last", (f, l) => `${f}.${l}`],
  ["firstlast", (f, l) => `${f}${l}`],
  ["flast", (f, l) => `${f[0]}${l}`],
  ["first_last", (f, l) => `${f}_${l}`],
  ["firstl", (f, l) => `${f}${l[0]}`],
  ["last", (_f, l) => l],
];

const ascii = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");

export function candidates(fullName: string, domain: string) {
  const parts = fullName.trim().split(/\s+/);
  const first = ascii(parts[0] ?? "");
  const last = ascii(parts.length > 1 ? parts[parts.length - 1] : "");
  if (!first) return [];
  return PATTERNS.filter(([, fn]) => last || fn.length === 1)
    .map(([pattern, fn]) => ({ pattern, address: `${fn(first, last)}@${domain}` }))
    .filter((c) => !c.address.startsWith("@"));
}

// ── MX lookup: cached, time-boxed, bounded concurrency ───────────────────────
const resolver = new dns.Resolver({ timeout: 3000, tries: 2 });
const mxCache = new Map<string, Promise<MxResult>>();

export type MxResult = { domain: string; ok: boolean; hosts: string[]; ms: number; note?: string };

/** MX records per domain, falling back to an A record (RFC 5321 implicit MX). */
export function lookupMx(domain: string): Promise<MxResult> {
  const key = domain.toLowerCase();
  let hit = mxCache.get(key);
  if (!hit) {
    hit = (async () => {
      const t0 = Date.now();
      try {
        const mx = await resolver.resolveMx(key);
        const hosts = mx.sort((a, b) => a.priority - b.priority).map((m) => m.exchange.toLowerCase());
        // A "null MX" (RFC 7505) means the domain explicitly accepts no mail.
        if (hosts.length === 1 && hosts[0] === "") return { domain: key, ok: false, hosts: [], ms: Date.now() - t0, note: "null MX" };
        return { domain: key, ok: hosts.length > 0, hosts, ms: Date.now() - t0 };
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code === "ENODATA" || code === "ENOTFOUND") {
          try {
            await resolver.resolve4(key);
            return { domain: key, ok: true, hosts: [key], ms: Date.now() - t0, note: "implicit MX (A record)" };
          } catch {
            /* fall through */
          }
        }
        return { domain: key, ok: false, hosts: [], ms: Date.now() - t0, note: String(code ?? err) };
      }
    })();
    mxCache.set(key, hit);
  }
  return hit;
}

/** Run `fn` over `items` with at most `limit` in flight. */
export async function pooled<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    }),
  );
  return results;
}

// ── SMTP: reachability and mailbox probing (opt-in, never run on founders) ───
/** Can this machine open an outbound connection to port 25 at all? Many ISPs and clouds block it. */
export function portReachable(host: string, port = 25, timeoutMs = 4000): Promise<{ open: boolean; banner?: string; ms: number }> {
  const t0 = Date.now();
  return new Promise((resolve) => {
    const sock = net.connect({ host, port });
    const done = (open: boolean, banner?: string) => {
      sock.destroy();
      resolve({ open, banner, ms: Date.now() - t0 });
    };
    sock.setTimeout(timeoutMs, () => done(false));
    sock.once("error", () => done(false));
    sock.once("data", (d) => done(true, d.toString().split("\r\n")[0]));
  });
}

/** One RCPT TO conversation. Sends no message. Returns the SMTP reply code for the recipient. */
export function smtpRcpt(mxHost: string, address: string, timeoutMs = 8000): Promise<number | null> {
  return new Promise((resolve) => {
    const sock = net.connect({ host: mxHost, port: 25 });
    const steps = ["EHLO verify.local", "MAIL FROM:<probe@verify.local>", `RCPT TO:<${address}>`, "QUIT"];
    let step = -1;
    let result: number | null = null;
    sock.setTimeout(timeoutMs, () => sock.destroy());
    sock.on("error", () => resolve(null));
    sock.on("close", () => resolve(result));
    sock.on("data", (buf) => {
      const code = parseInt(buf.toString().slice(0, 3), 10);
      if (step === 2) result = code;
      if (code >= 400 && step < 2) return sock.destroy();
      step++;
      if (step < steps.length) sock.write(steps[step] + "\r\n");
    });
  });
}

export type Verdict = "verified" | "likely" | "unverified" | "invalid";

/** RCPT probe + catch-all check. A catch-all server accepts everything, so "accepted" proves nothing there. */
export async function probeMailbox(mxHost: string, address: string): Promise<{ verdict: Verdict; reason: string }> {
  const domain = address.split("@")[1];
  const code = await smtpRcpt(mxHost, address);
  if (code === null) return { verdict: "unverified", reason: "SMTP unreachable (port 25 blocked or server refused)" };
  if (code >= 500) return { verdict: "invalid", reason: `rejected (${code})` };
  if (code >= 400) return { verdict: "unverified", reason: `temporary failure / greylisted (${code})` };

  const bogus = `zz-${Math.random().toString(36).slice(2, 10)}@${domain}`;
  const bogusCode = await smtpRcpt(mxHost, bogus);
  if (bogusCode !== null && bogusCode < 400) return { verdict: "likely", reason: "catch-all domain: accepts any address" };
  return { verdict: "verified", reason: `accepted (${code}), and a bogus address was rejected` };
}
