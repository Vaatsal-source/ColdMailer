"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2, Plus, UploadCloud, X } from "lucide-react";
import { Chip, PageHeader } from "@/components/app/ui";
import type { ProfileFacts } from "@/lib/db/schema";

const GROUPS: { key: keyof ProfileFacts; title: string; kind?: "company" | "skill" | "interest"; hint: string }[] = [
  { key: "education", title: "Education", hint: "e.g. IIT Roorkee" },
  { key: "companies", title: "Companies", kind: "company", hint: "e.g. Razorpay" },
  { key: "skills", title: "Skills", kind: "skill", hint: "e.g. PostgreSQL" },
  { key: "interests", title: "Interests", kind: "interest", hint: "e.g. Fintech" },
];

export default function BackgroundForm({ initial, initialName }: { initial: ProfileFacts; initialName: string }) {
  const router = useRouter();
  const [facts, setFacts] = useState<ProfileFacts>(initial);
  const [name, setName] = useState(initialName);
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState<"read" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasFacts = Object.values(facts).some((v) => v.length);

  async function read(init: RequestInit) {
    setBusy("read");
    setError(null);
    const res = await fetch("/api/profile", { method: "POST", ...init });
    const json = await res.json();
    setBusy(null);
    if (!res.ok) return setError(json.error ?? "Could not read that");
    // Merge rather than replace, so earlier edits survive a second upload.
    setFacts((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(json.facts) as (keyof ProfileFacts)[]) next[k] = [...new Set([...prev[k], ...json.facts[k]])];
      return next;
    });
  }

  function pickFile(file?: File) {
    if (!file) return;
    setFileName(file.name);
    const body = new FormData();
    body.set("file", file);
    void read({ body });
  }

  async function save() {
    setBusy("save");
    setError(null);
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facts, name }),
    });
    const json = await res.json();
    setBusy(null);
    if (!res.ok) return setError(json.error ?? "Could not save");
    router.push("/app/people");
  }

  const remove = (key: keyof ProfileFacts, value: string) =>
    setFacts((f) => ({ ...f, [key]: f[key].filter((x) => x !== value) }));
  const add = (key: keyof ProfileFacts, value: string) => {
    const v = value.trim();
    if (v) setFacts((f) => ({ ...f, [key]: [...new Set([...f[key], v])] }));
  };

  return (
    <>
      <PageHeader eyebrow="Step 1" title={<>Tell us <span className="serif">who you are.</span></>} />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4">
          <label
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); pickFile(e.dataTransfer.files[0]); }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border border-dashed p-10 text-center transition ${
              dragging ? "border-ember bg-ember/10" : "border-line bg-panel hover:border-white/30"
            }`}
          >
            {busy === "read" ? <Loader2 className="size-8 animate-spin text-glow" /> : <UploadCloud className="size-8 text-glow" />}
            <span className="text-lg">{fileName ?? "Drop your CV here"}</span>
            <span className="text-xs text-white/50">PDF up to 5 MB · text is read once to find facts, and the file is not stored</span>
            <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
          </label>

          <div className="glass rounded-3xl p-5">
            <label htmlFor="about" className="eyebrow text-white/60">Or write a few lines</label>
            <textarea
              id="about"
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Where did you study? Where have you worked or interned? What do you build with? What startups excite you?"
              className="mt-3 w-full resize-none rounded-xl bg-black/30 p-3 text-sm outline-none ring-1 ring-line placeholder:text-white/30 focus:ring-ember"
            />
            <button
              disabled={busy !== null || text.trim().length < 20}
              onClick={() => read({ headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) })}
              className="mt-3 rounded-full border border-line px-5 py-2 text-sm transition hover:bg-white/10 disabled:opacity-40"
            >
              Find facts in this text
            </button>
          </div>
        </section>

        <section className="glass rounded-3xl p-6">
          <p className="eyebrow mb-1 text-glow">What we found</p>
          <p className="mb-6 text-sm text-white/50">Fix anything wrong and add what we missed. Only these confirmed facts are ever used in an email.</p>

          <div className="mb-5">
            <label htmlFor="display-name" className="eyebrow mb-2 block text-white/50">Your name (signs your emails)</label>
            <input
              id="display-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              autoComplete="name"
              placeholder="e.g. Asha Verma"
              className="w-full rounded-xl bg-black/30 px-4 py-2.5 text-sm outline-none ring-1 ring-line placeholder:text-white/25 focus:ring-ember"
            />
          </div>

          {GROUPS.map((g) => (
            <div key={g.key} className="mb-5">
              <h2 className="eyebrow mb-2 text-white/50">{g.title}</h2>
              <div className="flex flex-wrap items-center gap-2">
                {facts[g.key].map((v) => (
                  <span key={v} className="inline-flex items-center gap-1">
                    <Chip kind={g.kind}>{v}</Chip>
                    <button aria-label={`Remove ${v}`} onClick={() => remove(g.key, v)} className="text-white/30 hover:text-white">
                      <X className="size-3.5" />
                    </button>
                  </span>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const input = e.currentTarget.elements.namedItem("v") as HTMLInputElement;
                    add(g.key, input.value);
                    input.value = "";
                  }}
                  className="inline-flex items-center"
                >
                  <input name="v" placeholder={g.hint} aria-label={`Add to ${g.title}`} className="w-36 rounded-full bg-black/30 px-3 py-1 text-xs outline-none ring-1 ring-line placeholder:text-white/25 focus:ring-ember" />
                  <button aria-label={`Add ${g.title}`} className="ml-1 text-white/40 hover:text-white"><Plus className="size-4" /></button>
                </form>
              </div>
            </div>
          ))}

          {error && <p role="alert" className="mb-3 text-sm text-red-300">{error}</p>}

          <button
            onClick={save}
            disabled={!hasFacts || busy !== null}
            className="mt-4 flex w-full items-center justify-between rounded-full bg-white py-2 pl-6 pr-2 text-black transition enabled:hover:scale-[1.01] disabled:opacity-40"
          >
            <span className="font-medium">{busy === "save" ? "Matching…" : "Confirm & find people"}</span>
            <span className="grid size-10 place-items-center rounded-full bg-ink text-white">
              {busy === "save" ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
            </span>
          </button>
        </section>
      </div>
    </>
  );
}
