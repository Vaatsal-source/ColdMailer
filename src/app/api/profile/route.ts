// pdf-parse/worker must be imported before pdf-parse. It ships the PDF worker embedded as a
// data URL, so nothing has to be found on disk, which is what breaks in serverless bundles.
import { CanvasFactory, getData } from "pdf-parse/worker";
import { PDFParse } from "pdf-parse";
import { connection } from "next/server";
import { auth } from "@/lib/auth/server";
import { embed } from "@/lib/ai/embed";
import { db, schema } from "@/lib/db";
import type { ProfileFacts } from "@/lib/db/schema";
import { extractFacts, profileToText } from "@/lib/profile/extract";
import { limited, RULES } from "@/lib/rate-limit";
import { createTimer } from "@/lib/timing";

// First request on a cold function downloads the ~23 MB MiniLM weights, so allow extra time.
export const maxDuration = 60;

PDFParse.setWorker(getData());

const MAX_PDF_BYTES = 5 * 1024 * 1024;
const MAX_ITEMS = 25;

async function userId() {
  const { data } = await auth.getSession();
  return data?.user?.id ?? null;
}

const bad = (error: string, status = 400) => Response.json({ error }, { status });

/** Parse a CV (PDF) or free text into suggested facts. Nothing is stored here. */
export async function POST(req: Request) {
  await connection();
  const t = createTimer();
  const uid = await t.time("session", () => userId());
  if (!uid) return bad("Unauthorized", 401);
  const slowDown = await t.time("ratelimit", () => limited(req, RULES.cvParse, uid));
  if (slowDown) return slowDown;

  let text = "";
  const type = req.headers.get("content-type") ?? "";

  if (type.includes("multipart/form-data")) {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return bad("Attach a PDF as `file`");
    if (file.type !== "application/pdf") return bad("Only PDF files are supported");
    if (file.size > MAX_PDF_BYTES) return bad("PDF is larger than 5 MB");
    let parser: PDFParse | null = null;
    try {
      parser = new PDFParse({ data: new Uint8Array(await file.arrayBuffer()), CanvasFactory });
      text = (await parser.getText()).text;
    } catch (err) {
      // Log the real cause for the server logs; the user gets a friendly message.
      console.error("[profile] PDF parse failed:", err);
      return bad("Could not read that PDF. Is it a scanned image? Try pasting text instead.", 422);
    } finally {
      await parser?.destroy().catch(() => undefined);
    }
  } else {
    const body = (await req.json().catch(() => null)) as { text?: unknown } | null;
    if (typeof body?.text !== "string") return bad("Send { text } or a PDF");
    text = body.text.slice(0, 20_000);
  }

  if (text.trim().length < 20) return bad("Not enough text to read", 422);
  return t.stamp(Response.json({ facts: extractFacts(text), chars: text.length }));
}

function cleanList(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const items = v.filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, 80)).filter(Boolean);
  return [...new Set(items)].slice(0, MAX_ITEMS);
}

/** Save the facts the user confirmed, and embed them for semantic ranking. */
export async function PUT(req: Request) {
  await connection();
  const t = createTimer();
  const uid = await t.time("session", () => userId());
  if (!uid) return bad("Unauthorized", 401);
  const slowDown = await t.time("ratelimit", () => limited(req, RULES.profileSave, uid));
  if (slowDown) return slowDown;

  const body = (await req.json().catch(() => null)) as { facts?: Record<string, unknown>; name?: unknown } | null;
  const f = body?.facts;
  const displayName = typeof body?.name === "string" ? body.name.replace(/\s+/g, " ").trim().slice(0, 60) || null : null;
  const facts: ProfileFacts | null =
    f && cleanList(f.education) && cleanList(f.companies) && cleanList(f.skills) && cleanList(f.interests)
      ? { education: cleanList(f.education)!, companies: cleanList(f.companies)!, skills: cleanList(f.skills)!, interests: cleanList(f.interests)! }
      : null;
  if (!facts) return bad("facts must have education, companies, skills and interests as string arrays");

  // If the model can't load (e.g. cold serverless start), ranking falls back to overlap only.
  const embedding = await t.time("embed", () => embed(profileToText(facts)).catch(() => null));

  await t.time("db", () =>
    db
      .insert(schema.profiles)
      .values({ userId: uid, facts, embedding, displayName })
      .onConflictDoUpdate({ target: schema.profiles.userId, set: { facts, embedding, displayName, updatedAt: new Date() } }),
  );

  return t.stamp(Response.json({ ok: true, semantic: embedding !== null }));
}
