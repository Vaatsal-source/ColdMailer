"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { CalendarPlus, Loader2, Sparkles } from "lucide-react";
import { detectDates, fromInputValue, toInputValue, type Detected } from "@/lib/calendar/calendar";

type Person = { id: string; name: string; company: string };

const label = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const field = "w-full rounded-xl bg-black/30 px-4 py-2.5 text-sm outline-none ring-1 ring-line placeholder:text-white/25 focus:ring-ember";

/**
 * Add an appointment by hand, or paste a founder's reply and let the page pick out dates and times.
 * The pasted text is read here in the browser by rules. It is never sent anywhere or stored.
 */
export default function AppointmentForm({ people }: { people: Person[] }) {
  const router = useRouter();
  const id = useId();
  const [personId, setPersonId] = useState("");
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [duration, setDuration] = useState(30);
  const [where, setWhere] = useState("");
  const [notes, setNotes] = useState("");
  const [pasted, setPasted] = useState("");
  const [found, setFound] = useState<Detected[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const person = people.find((p) => p.id === personId);

  function detect() {
    setFound(detectDates(pasted));
  }

  function use(d: Detected) {
    setWhen(toInputValue(d.when));
    if (!notes) setNotes(`From the reply: "${d.text}"${d.hasTime ? "" : " (no time was stated, so 10:00 is a placeholder)"}`);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const startsAt = fromInputValue(when);
    if (!startsAt) return setError("Choose a date and time.");
    const finalTitle = title.trim() || (person ? `Call with ${person.name}` : "");
    if (!finalTitle) return setError("Give it a title, or pick a founder.");
    setBusy(true);
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: finalTitle, startsAt: startsAt.toISOString(), durationMin: duration, location: where, notes, personId: personId || undefined }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(json.error ?? "Could not save that");
    setTitle(""); setWhen(""); setWhere(""); setNotes(""); setPersonId(""); setFound(null); setPasted("");
    router.refresh();
  }

  return (
    <section className="glass mb-10 rounded-3xl p-6" aria-label="Add an appointment">
      <p className="eyebrow mb-1 text-glow">Add an appointment</p>
      <p className="mb-5 text-sm text-white/50">A call or interview you arranged. Times are India time (IST).</p>

      <div className="mb-6 rounded-2xl bg-black/20 p-4">
        <label htmlFor={`${id}-paste`} className="eyebrow text-white/60">Got a reply? Paste it to find the dates</label>
        <textarea
          id={`${id}-paste`}
          rows={4}
          value={pasted}
          onChange={(e) => { setPasted(e.target.value); setFound(null); }}
          placeholder={"e.g. Happy to chat. Could you do Thursday at 4 pm, or 15 Dec at 11:30?"}
          className={`${field} mt-3 resize-none`}
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" onClick={detect} disabled={pasted.trim().length < 3} className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2 text-sm transition hover:bg-white/10 disabled:opacity-40">
            <Sparkles className="size-4" /> Find dates
          </button>
          <span className="text-xs text-white/40">Read in your browser by simple rules. Nothing pasted is sent or stored. Check each result.</span>
        </div>
        {found && (
          <div className="mt-4" role="status">
            {found.length === 0 ? (
              <p className="text-sm text-white/55">No dates found. Try something like &quot;15 Dec at 3 pm&quot; or &quot;Friday at 4pm&quot;, or enter it below.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {found.map((d) => (
                  <li key={`${d.when.getTime()}-${d.hasTime}`}>
                    <button type="button" onClick={() => use(d)} className="rounded-2xl border border-line bg-white/5 px-3 py-2 text-left text-xs transition hover:border-ember">
                      <span className="block text-sm">{label.format(d.when)}</span>
                      <span className="text-white/45">from “{d.text}”{d.hasTime ? "" : " · no time stated"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor={`${id}-person`} className="eyebrow mb-2 block text-white/50">Founder (optional)</label>
          <select id={`${id}-person`} value={personId} onChange={(e) => setPersonId(e.target.value)} className={field}>
            <option value="" className="bg-ink">None</option>
            {people.map((p) => <option key={p.id} value={p.id} className="bg-ink">{p.name} · {p.company}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-title`} className="eyebrow mb-2 block text-white/50">Title</label>
          <input id={`${id}-title`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={person ? `Call with ${person.name}` : "e.g. Intro call"} className={field} />
        </div>
        <div>
          <label htmlFor={`${id}-when`} className="eyebrow mb-2 block text-white/50">Date and time (IST)</label>
          <input id={`${id}-when`} type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required className={`${field} [color-scheme:dark]`} />
        </div>
        <div>
          <label htmlFor={`${id}-len`} className="eyebrow mb-2 block text-white/50">Length</label>
          <select id={`${id}-len`} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={field}>
            {[15, 30, 45, 60, 90].map((m) => <option key={m} value={m} className="bg-ink">{m} minutes</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-where`} className="eyebrow mb-2 block text-white/50">Place or link (optional)</label>
          <input id={`${id}-where`} value={where} onChange={(e) => setWhere(e.target.value)} maxLength={200} placeholder="e.g. Google Meet link" className={field} />
        </div>
        <div>
          <label htmlFor={`${id}-notes`} className="eyebrow mb-2 block text-white/50">Notes (optional)</label>
          <input id={`${id}-notes`} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} className={field} />
        </div>
        <div className="md:col-span-2">
          {error && <p role="alert" className="mb-3 text-sm text-red-300">{error}</p>}
          <button disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 font-medium text-black transition enabled:hover:scale-[1.02] disabled:opacity-50">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <CalendarPlus className="size-4" />} Add to calendar
          </button>
        </div>
      </form>
    </section>
  );
}
