/**
 * Dates for the calendar: India time helpers, follow-up suggestions, and date detection in text
 * the user pastes. Pure and standalone, so it runs in the browser and in tests.
 *
 * Detection is rule-based and runs only on text the user pastes. Nothing is read from an inbox.
 * Every time in the app is India Standard Time (UTC+5:30, no daylight saving).
 */

const IST_MIN = 330;
const MIN = 60_000;
const DAY = 86_400_000;

export const FOLLOW_UP_DAYS = 5;
export const DEFAULT_HOUR = 10;

export type Parts = { y: number; m: number; d: number; hh: number; mm: number; dow: number };

export function istParts(date: Date): Parts {
  const s = new Date(date.getTime() + IST_MIN * MIN);
  return { y: s.getUTCFullYear(), m: s.getUTCMonth() + 1, d: s.getUTCDate(), hh: s.getUTCHours(), mm: s.getUTCMinutes(), dow: s.getUTCDay() };
}

export function fromIst(y: number, m: number, d: number, hh = 0, mm = 0): Date {
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - IST_MIN * MIN);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Value for an <input type="datetime-local">, in India time. */
export function toInputValue(date: Date): string {
  const p = istParts(date);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.hh)}:${pad(p.mm)}`;
}

/** Reads a datetime-local value as India time. Null when it is not a real date. */
export function fromInputValue(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d, hh, mm] = m.slice(1).map(Number);
  const date = fromIst(y, mo, d, hh, mm);
  const back = istParts(date);
  return back.y === y && back.m === mo && back.d === d && back.hh === hh && back.mm === mm ? date : null;
}

/** The suggested follow-up: a few days after sending, at 10:00 India time. */
export function suggestFollowUp(sentAt: Date, days = FOLLOW_UP_DAYS): Date {
  const p = istParts(new Date(sentAt.getTime() + days * DAY));
  return fromIst(p.y, p.m, p.d, DEFAULT_HOUR, 0);
}

// ── Detecting dates in pasted text ───────────────────────────────────────────────

export type Detected = { when: Date; hasTime: boolean; text: string };

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const monthNumber = (name: string) => MONTHS[name.slice(0, 3).toLowerCase()];

type Hit = { start: number; end: number; day: { y: number; m: number; d: number } };

type Time = { start: number; end: number; hh: number; mm: number; text: string };

const validDay = (y: number, m: number, d: number) => {
  const p = istParts(fromIst(y, m, d));
  return p.y === y && p.m === m && p.d === d;
};

export function detectDates(text: string, now: Date = new Date()): Detected[] {
  const today = istParts(now);
  const todayKey = today.y * 10_000 + today.m * 100 + today.d;
  const hits: Hit[] = [];
  const taken: [number, number][] = [];
  const free = (s: number, e: number) => !taken.some(([a, b]) => s < b && e > a);
  const add = (s: number, e: number, y: number | undefined, m: number, d: number) => {
    if (!free(s, e)) return;
    // No year given: the next time that day comes round.
    let year = y ?? today.y;
    if (y === undefined && year * 10_000 + m * 100 + d < todayKey) year += 1;
    if (!validDay(year, m, d)) return;
    taken.push([s, e]);
    hits.push({ start: s, end: e, day: { y: year, m, d } });
  };
  const addOffset = (s: number, e: number, days: number) => {
    if (!free(s, e)) return;
    const p = istParts(new Date(fromIst(today.y, today.m, today.d).getTime() + days * DAY));
    taken.push([s, e]);
    hits.push({ start: s, end: e, day: { y: p.y, m: p.m, d: p.d } });
  };

  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) add(m.index, m.index + m[0].length, +m[1], +m[2], +m[3]);

  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b(?:,?\\s+(\\d{4}))?`, "gi"))) {
    if (m[2] === "may") continue; // the verb: "at 3 may work"
    add(m.index, m.index + m[0].length, m[3] ? +m[3] : undefined, monthNumber(m[2]), +m[1]);
  }
  for (const m of text.matchAll(new RegExp(`\\b${MONTH}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`, "gi"))) {
    if (m[1] === "may") continue;
    add(m.index, m.index + m[0].length, m[3] ? +m[3] : undefined, monthNumber(m[1]), +m[2]);
  }

  // Numeric dates are day first, as in India. Without a year only "/" is accepted ("2-3 days" is not a date).
  for (const m of text.matchAll(/\b(\d{1,2})([/-])(\d{1,2})(?:\2(\d{2}|\d{4}))?\b/g)) {
    if (!m[4] && m[2] !== "/") continue;
    const year = m[4] ? (m[4].length === 2 ? 2000 + +m[4] : +m[4]) : undefined;
    add(m.index, m.index + m[0].length, year, +m[3], +m[1]);
  }

  for (const m of text.matchAll(/\b(day after tomorrow|tomorrow|today)\b/gi)) {
    addOffset(m.index, m.index + m[0].length, { today: 0, tomorrow: 1, "day after tomorrow": 2 }[m[1].toLowerCase()]!);
  }
  for (const m of text.matchAll(/\bin (\d{1,2}) (day|days|week|weeks)\b/gi)) {
    addOffset(m.index, m.index + m[0].length, +m[1] * (m[2].toLowerCase().startsWith("week") ? 7 : 1));
  }
  for (const m of text.matchAll(new RegExp(`\\b(?:(next|this|coming)\\s+)?(${WEEKDAYS.join("|")})\\b`, "gi"))) {
    const target = WEEKDAYS.indexOf(m[2].toLowerCase());
    // "this Friday" can be today; a bare or "next" weekday is the next one after today.
    let ahead = (target - today.dow + 7) % 7;
    if (ahead === 0 && m[1]?.toLowerCase() !== "this") ahead = 7;
    addOffset(m.index, m.index + m[0].length, ahead);
  }

  // Times, found per line, and matched to the nearest date on that line.
  const times: Time[] = [];
  for (const m of text.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?(?!\w)/gi)) {
    const h12 = +m[1];
    const mm = m[2] ? +m[2] : 0;
    if (h12 < 1 || h12 > 12 || mm > 59) continue;
    const hh = (h12 % 12) + (m[3].toLowerCase() === "p" ? 12 : 0);
    times.push({ start: m.index, end: m.index + m[0].length, hh, mm, text: m[0] });
  }
  for (const m of text.matchAll(/(?<![\d:])([01]?\d|2[0-3]):([0-5]\d)(?![\d:]|\s*[ap]\.?m)/gi)) {
    const hh = +m[1];
    // "3:30" alone could be morning or afternoon, so only 8 to 12 and 13 to 23 are taken as written.
    if (hh < 8) continue;
    times.push({ start: m.index, end: m.index + m[0].length, hh, mm: +m[2], text: m[0] });
  }
  for (const m of text.matchAll(/\bnoon\b/gi)) times.push({ start: m.index, end: m.index + 4, hh: 12, mm: 0, text: m[0] });

  const lineOf = (i: number) => {
    const s = text.lastIndexOf("\n", i - 1) + 1;
    const e = text.indexOf("\n", i);
    return [s, e === -1 ? text.length : e] as const;
  };

  const out = new Map<string, Detected>();
  for (const h of hits) {
    const [ls, le] = lineOf(h.start);
    let best: Time | null = null;
    let bestGap = 41;
    for (const t of times) {
      if (t.start < ls || t.end > le) continue;
      const gap = t.start >= h.end ? t.start - h.end : h.start - t.end;
      if (gap >= 0 && gap < bestGap) [best, bestGap] = [t, gap];
    }
    const when = fromIst(h.day.y, h.day.m, h.day.d, best?.hh ?? DEFAULT_HOUR, best?.mm ?? 0);
    const dayKey = h.day.y * 10_000 + h.day.m * 100 + h.day.d;
    if (dayKey < todayKey) continue;
    const phrase = text.slice(h.start, h.end) + (best ? ` ${best.text}` : "");
    out.set(`${when.getTime()}:${!!best}`, { when, hasTime: !!best, text: phrase.replace(/\s+/g, " ").trim() });
  }
  return [...out.values()].sort((a, b) => a.when.getTime() - b.when.getTime());
}

// ── What the calendar page shows ─────────────────────────────────────────────────

export type CalendarItem = {
  key: string;
  kind: "appointment" | "followup";
  title: string;
  /** ISO instant. */
  when: string;
  durationMin: number;
  personId: string | null;
  personName: string | null;
  location: string | null;
  notes: string | null;
  /** Follow-ups only. */
  outreachId?: string;
  suggested?: boolean;
};

type OutreachRow = { id: string; personId: string; status: string; sentAt: Date | null; followUpAt: Date | null; name: string; company: string };
type AppointmentRow = { id: string; personId: string | null; title: string; startsAt: Date; durationMin: number; location: string | null; notes: string | null; name: string | null };

/** Follow-ups for emails that were sent and not yet answered, plus the user's appointments. */
export function buildItems(rows: OutreachRow[], appointments: AppointmentRow[]): CalendarItem[] {
  const items: CalendarItem[] = [];
  for (const r of rows) {
    if (r.status !== "sent" && r.status !== "opened") continue;
    const when = r.followUpAt ?? (r.sentAt ? suggestFollowUp(r.sentAt) : null);
    if (!when) continue;
    items.push({
      key: `f-${r.id}`,
      kind: "followup",
      title: `Follow up with ${r.name} (${r.company})`,
      when: when.toISOString(),
      durationMin: 15,
      personId: r.personId,
      personName: r.name,
      location: null,
      notes: null,
      outreachId: r.id,
      suggested: !r.followUpAt,
    });
  }
  for (const a of appointments) {
    items.push({
      key: `a-${a.id}`,
      kind: "appointment",
      title: a.title,
      when: a.startsAt.toISOString(),
      durationMin: a.durationMin,
      personId: a.personId,
      personName: a.name,
      location: a.location,
      notes: a.notes,
    });
  }
  return items.sort((a, b) => a.when.localeCompare(b.when));
}
