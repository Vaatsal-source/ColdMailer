"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { applySuggestion, softLower, suggest, type Suggestion } from "@/lib/suggest/suggest";
import { Chip, PageHeader } from "@/components/app/ui";
import type { MatchReason, ProfileFacts } from "@/lib/db/schema";

type Person = { id: string; name: string; role: string; company: string; sector: string };
type Sender = { name: string; email: string; facts: ProfileFacts };

const TEMPLATES = { short: "Short & direct", story: "Story-led", curious: "Curious question" } as const;
type TemplateKey = keyof typeof TEMPLATES;

/**
 * Templates interpolate ONLY the match reasons and the user's confirmed facts.
 * A draft therefore cannot claim anything that isn't in those lists, and the
 * same lists are shown beside the editor as "Facts used".
 */
function draft(key: TemplateKey, p: Person, reasons: MatchReason[], s: Sender) {
  const first = p.name.split(" ")[0];
  const me = s.name.split(" ")[0];
  const hook = reasons[0]?.label ?? null;
  const edu = s.facts.education[0];
  const skills = s.facts.skills.slice(0, 3);
  const intro = edu ? `I'm ${me}, from ${edu}` : `I'm ${me}`;
  const build = skills.length ? ` I work mostly with ${skills.join(", ")}.` : "";
  const common = hook ? ` We have something in common: ${hook}.` : "";
  const why = p.sector ? `what ${p.company} is building in ${softLower(p.sector)}` : `what ${p.company} is building`;

  switch (key) {
    case "story":
      return {
        subject: hook ? `${hook} → ${p.company}` : `Hello from ${me}`,
        body: `Hi ${first},\n\n${intro}.${common}${build}\n\nWhat drew me to ${p.company} is ${why}. I'd love to learn how your team thinks about it, and where someone like me could be useful.\n\nWould you be open to a 15-minute chat?\n\nThanks,\n${me}`,
      };
    case "curious":
      return {
        subject: `A question about ${p.company}`,
        body: `Hi ${first},\n\n${intro}.${common}\n\nQuick question: what is the hardest engineering problem at ${p.company} right now?${build}\n\nThanks for reading,\n${me}`,
      };
    default:
      return {
        subject: hook ? `${p.company} · ${hook}` : `Interested in ${p.company}`,
        body: `Hi ${first},\n\n${intro}.${common} I admire ${why}.${build}\n\nMay I send a short note on how I could contribute?\n\n${me}`,
      };
  }
}

export default function EmailEditor({ person, reasons, sender, saved }: { person: Person; reasons: MatchReason[]; sender: Sender; saved: { template: string; subject: string; body: string } | null }) {
  const initialKey = (saved && saved.template in TEMPLATES ? saved.template : "short") as TemplateKey;
  const [template, setTemplate] = useState<TemplateKey>(initialKey);
  const generated = useMemo(() => draft(template, person, reasons, sender), [template, person, reasons, sender]);
  const [edits, setEdits] = useState<{ key: TemplateKey; subject: string; body: string } | null>(
    saved ? { key: initialKey, subject: saved.subject, body: saved.body } : null,
  );
  const [state, setState] = useState<{ kind: "idle" | "saving" | "saved" | "sent" | "queued" | "error"; msg?: string; link?: string }>({ kind: "idle" });

  // Switching template discards manual edits on purpose: edits belong to one template.
  const current = edits?.key === template ? edits : { key: template, ...generated };
  const update = (patch: Partial<{ subject: string; body: string }>) => {
    setState({ kind: "idle" });
    setEdits({ ...current, ...patch });
  };

  const suggestions = useMemo(
    () =>
      suggest(current.body, {
        first: person.name.split(" ")[0],
        me: sender.name.split(" ")[0],
        company: person.company,
        sector: person.sector || undefined,
        education: sender.facts.education[0],
        skills: sender.facts.skills,
        reasons,
      }),
    [current.body, person, sender, reasons],
  );

  const accept = (s: Suggestion) => update({ body: applySuggestion(current.body, s) });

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
