"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { applySuggestion, draftEmail, suggestAll, type Context, type Suggestion } from "@/lib/suggest/suggest";
import { auditDraft, describeViolation } from "@/lib/suggest/audit";
import { sameCompany } from "@/lib/match/score";
import { INSTITUTES, INTERESTS, SKILLS } from "@/lib/profile/extract";
import { Chip, PageHeader } from "@/components/app/ui";
import type { MatchReason, ProfileFacts } from "@/lib/db/schema";

type Person = { id: string; name: string; role: string; company: string; sector: string };
type Sender = { name: string; email: string; facts: ProfileFacts };

const TEMPLATES = { short: "Short & direct", story: "Story-led", curious: "Curious question" } as const;
type TemplateKey = keyof typeof TEMPLATES;

export default function EmailEditor({ person, reasons, sender, saved, knownCompanies }: { person: Person; reasons: MatchReason[]; sender: Sender; saved: { template: string; subject: string; body: string } | null; knownCompanies: string[] }) {
  const initialKey = (saved && saved.template in TEMPLATES ? saved.template : "short") as TemplateKey;
  const [template, setTemplate] = useState<TemplateKey>(initialKey);
  const [variant, setVariant] = useState(0);
  const [more, setMore] = useState(0);
  // Everything a draft or suggestion may use: confirmed facts and match reasons, nothing else.
  const ctx = useMemo<Context>(
    () => ({
      first: person.name.split(" ")[0],
      me: sender.name.split(" ")[0],
      company: person.company,
      sector: person.sector || undefined,
      education: sender.facts.education[0],
      skills: sender.facts.skills,
      reasons,
    }),
    [person, sender, reasons],
  );
  const generated = useMemo(() => draftEmail(template, ctx, variant), [template, ctx, variant]);
  const editKey = `${template}:${variant}`;
  const [edits, setEdits] = useState<{ key: string; subject: string; body: string } | null>(
    saved ? { key: `${initialKey}:0`, subject: saved.subject, body: saved.body } : null,
  );
  const [state, setState] = useState<{ kind: "idle" | "saving" | "saved" | "sent" | "queued" | "error"; msg?: string; link?: string }>({ kind: "idle" });

  // Switching template or version discards manual edits on purpose: edits belong to one version.
  const current = edits?.key === editKey ? edits : { key: editKey, ...generated };
  const update = (patch: Partial<{ subject: string; body: string }>) => {
    setState({ kind: "idle" });
    setEdits({ ...current, ...patch });
  };

  const allSuggestions = useMemo(() => suggestAll(current.body, ctx), [current.body, ctx]);
  const suggestions = useMemo(() => {
    if (!allSuggestions.length) return [];
    const start = more % allSuggestions.length;
    return [...allSuggestions.slice(start), ...allSuggestions.slice(0, start)].slice(0, 3);
  }, [allSuggestions, more]);

  const accept = (s: Suggestion) => {
    setMore(0);
    update({ body: applySuggestion(current.body, s) });
  };

  // Claim check: does the draft mention a school, employer, skill or interest that is not confirmed?
  const violations = useMemo(
    () =>
      auditDraft(
        `${current.subject}
${current.body}`,
        { ...sender.facts, recipientCompany: person.company, recipientSector: person.sector || undefined },
        { institutes: INSTITUTES, companies: knownCompanies, skills: SKILLS, interests: INTERESTS },
        sameCompany,
      ),
    [current.subject, current.body, sender.facts, person.company, person.sector, knownCompanies],
  );

  const factsUsed = [...reasons.map((r) => r.label), ...(sender.facts.education[0] ? [sender.facts.education[0]] : []), ...sender.facts.skills.slice(0, 3)];

  async function post(url: string, body: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? "Request failed");
    return json as { status?: string; previewUrl?: string | null; transport?: string | null };
  }

  async function save(thenQueue: boolean) {
    setState({ kind: "saving" });
    try {
      await post("/api/emails", { personId: person.id, template, subject: current.subject, body: current.body, factsUsed });
      if (!thenQueue) return setState({ kind: "saved" });
      const r = await post("/api/outreach", { personId: person.id });
      if (r.status === "sent") setState({ kind: "sent", link: r.previewUrl ?? undefined, msg: r.transport === "gmail" ? "Sent to your inbox via Gmail" : "Preview ready (nothing was delivered)" });
      else if (r.status === "failed") setState({ kind: "error", msg: "The send failed. See the note in Outreach." });
      else setState({ kind: "queued" });
    } catch (e) {
      setState({ kind: "error", msg: e instanceof Error ? e.message : "Something went wrong" });
    }
  }

  const busy = state.kind === "saving";

  return (
    <>
      <PageHeader eyebrow="Step 3" title={<>Edit it until it <span className="serif">sounds like you.</span></>}>
        <p className="text-sm text-white/50">To: {person.name}, {person.company}</p>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="glass rounded-3xl p-6 lg:col-span-3">
          <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Template">
            {(Object.keys(TEMPLATES) as TemplateKey[]).map((k) => (
              <button key={k} role="tab" aria-selected={template === k} onClick={() => setTemplate(k)}
                className={`rounded-full border px-4 py-1.5 text-sm transition ${template === k ? "border-white bg-white text-black" : "border-line text-white/60 hover:text-white"}`}>
                {TEMPLATES[k]}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setVariant((v) => v + 1)}
            className="mb-5 rounded-full border border-line px-4 py-1.5 text-xs text-white/60 transition hover:border-white/40 hover:text-white"
          >
            Try different wording
          </button>

          <label className="eyebrow text-white/50" htmlFor="subject">Subject</label>
          <input id="subject" value={current.subject} onChange={(e) => update({ subject: e.target.value })}
            className="mb-5 mt-2 w-full rounded-xl bg-black/30 px-4 py-3 outline-none ring-1 ring-line focus:ring-ember" />

          <label className="eyebrow text-white/50" htmlFor="body">Message</label>
          <textarea id="body" rows={12} value={current.body} onChange={(e) => update({ body: e.target.value })}
            onKeyDown={(e) => {
              // Ctrl+Space accepts the top suggestion, like completion in a code editor.
              if (e.ctrlKey && e.code === "Space" && suggestions[0]) {
                e.preventDefault();
                accept(suggestions[0]);
              }
            }}
            className="mt-2 w-full resize-none rounded-xl bg-black/30 px-4 py-3 leading-relaxed outline-none ring-1 ring-line focus:ring-ember" />

          <div className="mt-3" aria-live="polite">
            {violations.length === 0 ? (
              <p className="flex items-center gap-2 text-xs text-emerald-300/90">
                <ShieldCheck className="size-3.5" /> Claim check: everything this draft says about you is a fact you confirmed.
              </p>
            ) : (
              <div role="alert" className="rounded-xl border border-amber-300/40 bg-amber-300/10 p-3 text-xs text-amber-100">
                <p className="mb-1 flex items-center gap-2 font-medium"><AlertTriangle className="size-3.5" /> Claim check: this draft mentions things you haven&apos;t confirmed</p>
                <ul className="list-disc space-y-0.5 pl-5">
                  {violations.map((v) => <li key={`${v.kind}:${v.text}`}>{describeViolation(v)}</li>)}
                </ul>
                <p className="mt-1 text-amber-100/70">Add it on the Background page, or remove it, so you only say what is true.</p>
              </div>
            )}
          </div>

          <div className="mt-3 min-h-[3.25rem]" aria-live="polite">
            {suggestions.length > 0 ? (
              <>
                <p className="eyebrow mb-2 text-white/40">Suggested next · Ctrl+Space accepts the first</p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button key={s.id} onClick={() => accept(s)}
                      className="rounded-xl border border-line bg-white/5 px-3 py-1.5 text-left text-xs text-white/75 transition hover:border-ember hover:text-white">
                      {s.text.replace("\n", " ")}
                    </button>
                  ))}
                  {allSuggestions.length > 3 && (
                    <button type="button" onClick={() => setMore((m) => m + 3)} className="rounded-xl px-3 py-1.5 text-xs text-white/50 underline underline-offset-4 hover:text-white">
                      More options
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-white/35">Draft complete. Read it once more before sending.</p>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button disabled={busy} onClick={() => save(true)} className="rounded-full bg-white px-6 py-3 font-medium text-black transition enabled:hover:scale-[1.02] disabled:opacity-50">
              Send test to myself
            </button>
            <button disabled={busy} onClick={() => save(false)} className="rounded-full border border-line px-6 py-3 transition enabled:hover:bg-white/10 disabled:opacity-50">
              Save draft
            </button>
            <button disabled title="Disabled during the assignment" className="rounded-full border border-line px-6 py-3 text-white/30">
              Send to {person.name.split(" ")[0]}
            </button>
          </div>
          <p className="mt-3 text-xs text-white/35">Test sends go to {sender.email} only. Real sending to founders is switched off.</p>
          {state.kind === "saved" && <p role="status" className="mt-3 flex items-center gap-2 text-sm text-emerald-300"><CheckCircle2 className="size-4" /> Draft saved</p>}
          {state.kind === "sent" && (
            <p role="status" className="mt-3 flex flex-wrap items-center gap-2 text-sm text-emerald-300">
              <CheckCircle2 className="size-4" /> {state.msg}
              {state.link && <a href={state.link} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Open preview</a>}
            </p>
          )}
          {state.kind === "queued" && <p role="status" className="mt-3 flex items-center gap-2 text-sm text-amber-200"><CheckCircle2 className="size-4" /> Queued for retry. See Outreach.</p>}
          {state.kind === "error" && <p role="alert" className="mt-3 text-sm text-red-300">{state.msg}</p>}
        </section>

        <aside className="space-y-4 lg:col-span-2">
          <div className="glass rounded-3xl p-6">
            <h2 className="eyebrow mb-3 flex items-center gap-2 text-glow"><ShieldCheck className="size-4" /> Facts used</h2>
            <p className="mb-4 text-sm text-white/50">Drafts are built only from these. Nothing else is claimed.</p>
            <div className="flex flex-wrap gap-2">
              {reasons.map((r) => <Chip key={r.label} kind={r.kind}>{r.label}</Chip>)}
              {sender.facts.education[0] && <Chip>{sender.facts.education[0]}</Chip>}
              {sender.facts.skills.slice(0, 3).map((s) => <Chip key={s} kind="skill">{s}</Chip>)}
              {!factsUsed.length && <span className="text-sm text-white/40">Add your background to personalise this.</span>}
            </div>
          </div>
          <div className="glass rounded-3xl p-6">
            <h2 className="eyebrow mb-3 flex items-center gap-2 text-glow"><Sparkles className="size-4" /> Autocomplete</h2>
            <p className="text-sm text-white/50">Suggestions come from a hand-written phrase bank and are filled only with the facts on this page. It runs in your browser with no model and no network.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
