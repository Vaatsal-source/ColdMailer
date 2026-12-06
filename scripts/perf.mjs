#!/usr/bin/env node
/**
 * Latency check for a running instance. Signs up a throwaway account, times the key routes,
 * prints a table, then deletes the account again through the app's own delete endpoint.
 *
 *   npm run perf -- https://your-app.vercel.app
 *   npm run perf -- http://localhost:3000 --runs=8
 *
 * "first" is the first request to a route (often a cold start), "median" and "max" cover the
 * remaining runs. Where a route sends a Server-Timing header, its steps are listed beneath.
 * Timings include the network distance from where you run this, so compare runs from the
 * same place rather than reading them as absolute server speed.
 */

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:\/\//.test(a)) ?? "http://localhost:3000").replace(/\/$/, "");
const runs = Math.max(2, Math.min(8, Number(args.find((a) => a.startsWith("--runs="))?.split("=")[1] ?? 5)));
const asJson = args.includes("--json");

// ── tiny cookie jar (fetch has none) ───────────────────────────────────────────
const jar = new Map();
const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
const absorb = (res) => {
  for (const line of res.headers.getSetCookie?.() ?? []) {
    const [pair] = line.split(";");
    const i = pair.indexOf("=");
    const name = pair.slice(0, i).trim();
    const value = pair.slice(i + 1);
    if (/max-age=0|expires=thu, 01 jan 1970/i.test(line) || value === "") jar.delete(name);
    else jar.set(name, value);
  }
};

async function call(method, path, body) {
  const headers = { Origin: base, Cookie: cookieHeader() };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const t0 = performance.now();
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
  const ttfb = performance.now() - t0;
  const text = await res.text();
  const total = performance.now() - t0;
  absorb(res);
  return { res, ttfb, total, text, timing: res.headers.get("server-timing") };
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const fmt = (ms) => (ms / 1000).toFixed(2).padStart(6);

// ── setup: throwaway account, a profile, a founder and a saved draft ───────────
const email = `e2e+perf${Date.now()}@example.com`;
const facts = { education: ["IIT Roorkee"], companies: ["Acme Labs"], skills: ["TypeScript", "APIs"], interests: ["Fintech"] };

const up = await call("POST", "/api/auth/sign-up/email", { email, password: `Perf-${Date.now()}-test`, name: "Perf Test" });
if (up.res.status !== 200) {
  console.error(`Sign-up failed (HTTP ${up.res.status}): ${up.text.slice(0, 200)}`);
  process.exit(1);
}
await call("PUT", "/api/profile", { facts, name: "Perf Test" });
const people = await call("GET", "/app/people");
const personId = people.text.match(/\/app\/people\/([0-9a-f-]{36})/)?.[1];
if (!personId) {
  console.error("Could not find a founder on the ranking page. Is the database seeded?");
  await call("DELETE", "/api/me/data");
  process.exit(1);
}
await call("POST", "/api/emails", { personId, template: "short", subject: "Hello", body: "Hi, this is a test.", factsUsed: [] });

// ── the measured routes ─────────────────────────────────────────────────────────
const routes = [
  ["GET  /                         (public)", "GET", "/"],
  ["GET  /api/auth/get-session", "GET", "/api/auth/get-session"],
  ["GET  /api/me", "GET", "/api/me"],
  ["POST /api/profile              (parse CV text)", "POST", "/api/profile", { text: "B.Tech at IIT Roorkee, intern at Acme Labs, TypeScript PostgreSQL APIs and fintech" }],
  ["PUT  /api/profile              (embed + save)", "PUT", "/api/profile", { facts, name: "Perf Test" }],
  ["GET  /app/people               (ranking)", "GET", "/app/people"],
  ["GET  /app/people/[id]          (founder)", "GET", `/app/people/${personId}`],
  ["GET  /app/review/[id]          (editor)", "GET", `/app/review/${personId}`],
  ["POST /api/emails               (save draft)", "POST", "/api/emails", { personId, template: "short", subject: "Hello", body: "Hi, this is a test.", factsUsed: [] }],
  ["POST /api/outreach             (queue + send)", "POST", "/api/outreach", { personId }],
  ["GET  /app/outreach", "GET", "/app/outreach"],
];

const report = [];
for (const [label, method, path, body] of routes) {
  const samples = [];
  for (let i = 0; i < runs; i++) samples.push(await call(method, path, body));
  const [first, ...rest] = samples;
  // Server-Timing steps, as the median across the warm runs.
  const steps = {};
  for (const s of rest) for (const m of (s.timing ?? "").matchAll(/([\w-]+);dur=([\d.]+)/g)) (steps[m[1]] ??= []).push(Number(m[2]));
  report.push({
    label,
    status: first.res.status,
    first: first.total,
    median: median(rest.map((s) => s.total)),
    max: Math.max(...rest.map((s) => s.total)),
    ttfb: median(rest.map((s) => s.ttfb)),
    steps: Object.fromEntries(Object.entries(steps).map(([k, v]) => [k, median(v)])),
  });
}

// ── cleanup: remove everything this run created ────────────────────────────────
const cleaned = (await call("DELETE", "/api/me/data")).res.status === 200;

if (asJson) {
  console.log(JSON.stringify({ base, runs, cleanedUp: cleaned, report }, null, 2));
} else {
  console.log(`\nLatency against ${base}  (${runs} runs per route, seconds)\n`);
  console.log(`${"route".padEnd(46)} ${"status".padStart(6)} ${"first".padStart(6)} ${"median".padStart(6)} ${"max".padStart(6)}  ttfb`);
  for (const r of report) {
    console.log(`${r.label.padEnd(46)} ${String(r.status).padStart(6)} ${fmt(r.first)} ${fmt(r.median)} ${fmt(r.max)}  ${fmt(r.ttfb)}`);
    const parts = Object.entries(r.steps).map(([k, v]) => `${k} ${v.toFixed(0)}ms`);
    if (parts.length) console.log(`${"".padEnd(46)}   server steps: ${parts.join(", ")}`);
  }
  console.log(`\nThrowaway account removed: ${cleaned ? "yes" : "NO - delete it by hand: " + email}`);
}
