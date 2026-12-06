"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarDays, Download, ExternalLink, Trash2 } from "lucide-react";
import { fromInputValue, toInputValue, type CalendarItem } from "@/lib/calendar/calendar";
import { buildIcs, googleCalendarLink, type CalEvent } from "@/lib/calendar/ics";

const when = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const btn = "inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs transition hover:bg-white/10 disabled:opacity-50";

function toEvent(i: CalendarItem): CalEvent {
  return {
    uid: i.key,
    title: i.title,
    start: new Date(i.when),
    durationMin: i.durationMin,
    location: i.location ?? undefined,
    description: [i.notes, i.kind === "followup" ? "Follow-up reminder from Coldstart." : null].filter(Boolean).join("\n") || undefined,
  };
}

function download(name: string, events: CalEvent[]) {
  const url = URL.createObjectURL(new Blob([buildIcs(events)], { type: "text/calendar;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

function Row({ item, now }: { item: CalendarItem; now: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState(toInputValue(new Date(item.when)));
  const start = new Date(item.when);
  const over = item.kind === "followup" && start.getTime() < now;
  const event = toEvent(item);

  async function call(url: string, method: string, body: unknown) {
    setBusy(true);
    setError(null);
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    if (!res.ok) return setError((await res.json().catch(() => ({}))).error ?? "Something went wrong");
    router.refresh();
  }

  return (
    <li className="glass rounded-2xl p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-white/50">
            {when.format(start)}
            {item.kind === "appointment" && ` · ${item.durationMin} min`}
            {over && <span className="ml-2 rounded-full bg-red-500/20 px-2 py-0.5 text-xs text-red-200">Overdue</span>}
            {item.kind === "followup" && item.suggested && <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/60">Suggested</span>}
          </p>
          <p className="mt-0.5">
            {item.personId ? <Link href={`/app/people/${item.personId}`} className="underline-offset-4 hover:underline">{item.title}</Link> : item.title}
          </p>
          {item.location && <p className="text-xs text-white/45">{item.location}</p>}
          {item.notes && <p className="text-xs text-white/45">{item.notes}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={googleCalendarLink(event)} target="_blank" rel="noopener noreferrer" className={btn}><ExternalLink className="size-3.5" /> Google Calendar</a>
          <button onClick={() => download(`coldstart-${item.key}.ics`, [event])} className={btn}><Download className="size-3.5" /> .ics</button>
          {item.kind === "appointment" && (
            <button onClick={() => { if (window.confirm("Delete this appointment?")) void call("/api/appointments", "DELETE", { id: item.key.slice(2) }); }} disabled={busy} aria-label={`Delete ${item.title}`} className={btn}>
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
      </div>
      {item.kind === "followup" && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-white/50">
          <label htmlFor={`fu-${item.key}`}>Change the follow-up date (IST)</label>
          <input id={`fu-${item.key}`} type="datetime-local" value={edit} onChange={(e) => setEdit(e.target.value)} className="rounded-lg bg-black/30 px-2 py-1 text-xs outline-none ring-1 ring-line [color-scheme:dark] focus:ring-ember" />
          <button
            disabled={busy || fromInputValue(edit) === null}
            onClick={() => void call("/api/outreach", "PATCH", { id: item.outreachId, followUpAt: fromInputValue(edit)!.toISOString() })}
            className={btn}
          >
            Save
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
    </li>
  );
}

export default function CalendarView({ items, now }: { items: CalendarItem[]; now: number }) {
  // An appointment is "past" once it has ended. Follow-ups stay up until they are answered, so they show as overdue.
  const isPast = (i: CalendarItem) => i.kind === "appointment" && new Date(i.when).getTime() + i.durationMin * 60_000 < now;
  const upcoming = items.filter((i) => !isPast(i));
  const past = items.filter(isPast).reverse();

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="eyebrow text-white/50">Coming up</h2>
        {upcoming.length > 0 && (
          <button onClick={() => download("coldstart-calendar.ics", upcoming.map(toEvent))} className={btn}>
            <CalendarDays className="size-3.5" /> Download all (.ics)
          </button>
        )}
      </div>
      {upcoming.length === 0 ? (
        <p className="glass rounded-2xl p-6 text-sm text-white/55">Nothing coming up. Follow-up reminders appear here after you send an email, and you can add appointments above.</p>
      ) : (
        <ul className="space-y-3">{upcoming.map((i) => <Row key={i.key} item={i} now={now} />)}</ul>
      )}
      {past.length > 0 && (
        <>
          <h2 className="eyebrow mb-4 mt-10 text-white/50">Past</h2>
          <ul className="space-y-3 opacity-60">{past.map((i) => <Row key={i.key} item={i} now={now} />)}</ul>
        </>
      )}
    </>
  );
}
